import { prisma } from "./lib/prisma";
import { scheduleGameJob } from "./lib/queues";
import { msUntil } from "./lib/time";
import {
  handleBuildComplete,
  handleCommandArrive,
  handleCommandReturn,
  handleTrainComplete,
} from "./workers/handlers";

/**
 * Startup reconciliation (Doc 01 §10.6): anything whose completesAt/arrivesAt
 * is in the past but still pending lost its Redis job to a crash — resolve it
 * now, in deterministic order. Future work is re-scheduled; deterministic
 * jobIds make double-adds a no-op.
 */
export async function reconcile() {
  const nowDate = new Date();

  const overdueBuilds = await prisma.buildQueueItem.findMany({
    where: { completesAt: { lte: nowDate } },
    orderBy: { completesAt: "asc" },
  });
  for (const item of overdueBuilds) await handleBuildComplete(item.id);

  const overdueTrains = await prisma.trainQueueItem.findMany({
    where: { completesAt: { lte: nowDate } },
    orderBy: { completesAt: "asc" },
  });
  for (const item of overdueTrains) await handleTrainComplete(item.id);

  const overdueCommands = await prisma.command.findMany({
    where: { status: "MARCHING", arrivesAt: { lte: nowDate } },
    orderBy: [{ arrivesAt: "asc" }, { departedAt: "asc" }, { id: "asc" }],
  });
  for (const cmd of overdueCommands) {
    if (cmd.kind === "RETURN") await handleCommandReturn(cmd.id);
    else await handleCommandArrive(cmd.id);
  }

  // Re-schedule future jobs (idempotent thanks to deterministic jobIds)
  const futureBuilds = await prisma.buildQueueItem.findMany({
    where: { completesAt: { gt: nowDate } },
  });
  for (const item of futureBuilds) {
    await scheduleGameJob("build.complete", item.id, msUntil(item.completesAt));
  }
  const futureTrains = await prisma.trainQueueItem.findMany({
    where: { completesAt: { gt: nowDate } },
  });
  for (const item of futureTrains) {
    await scheduleGameJob("train.complete", item.id, msUntil(item.completesAt));
  }
  const futureCommands = await prisma.command.findMany({
    where: { status: "MARCHING", arrivesAt: { gt: nowDate } },
  });
  for (const cmd of futureCommands) {
    const name = cmd.kind === "RETURN" ? "command.return" : "command.arrive";
    await scheduleGameJob(name, cmd.id, msUntil(cmd.arrivesAt));
  }

  const total =
    overdueBuilds.length + overdueTrains.length + overdueCommands.length;
  if (total > 0) console.log(`reconciled ${total} overdue timer(s)`);
}
