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
 * Resolve everything whose completesAt/arrivesAt is in the past but is still
 * pending (its Redis job was lost to a crash, or the commit-then-schedule gap
 * swallowed it). Handlers are idempotent, so overlapping with live worker
 * jobs is safe. `graceMs` avoids racing jobs that are due right now.
 */
export async function resolveOverdue(graceMs = 0) {
  const cutoff = new Date(Date.now() - graceMs);

  const overdueBuilds = await prisma.buildQueueItem.findMany({
    where: { completesAt: { lte: cutoff } },
    orderBy: { completesAt: "asc" },
  });
  for (const item of overdueBuilds) await handleBuildComplete(item.id);

  const overdueTrains = await prisma.trainQueueItem.findMany({
    where: { completesAt: { lte: cutoff } },
    orderBy: { completesAt: "asc" },
  });
  for (const item of overdueTrains) await handleTrainComplete(item.id);

  const overdueCommands = await prisma.command.findMany({
    where: { status: "MARCHING", arrivesAt: { lte: cutoff } },
    orderBy: [{ arrivesAt: "asc" }, { departedAt: "asc" }, { id: "asc" }],
  });
  for (const cmd of overdueCommands) {
    if (cmd.kind === "RETURN") await handleCommandReturn(cmd.id);
    else await handleCommandArrive(cmd.id);
  }

  return overdueBuilds.length + overdueTrains.length + overdueCommands.length;
}

/**
 * Periodic safety net for the commit-then-schedule gap: a crash (or Redis
 * outage) between a DB commit and its BullMQ add leaves the row pending with
 * no job. The sweep turns "stuck until next restart" into "stuck ≤60s".
 */
export function startReconcileSweep(intervalMs = 60_000) {
  const timer = setInterval(() => {
    resolveOverdue(10_000).catch((err) => console.error("reconcile sweep failed", err));
  }, intervalMs);
  timer.unref();
  return timer;
}

/**
 * Startup reconciliation (Doc 01 §10.6): resolve overdue work, then
 * re-schedule future jobs. Deterministic jobIds make double-adds a no-op.
 */
export async function reconcile() {
  const nowDate = new Date();
  const total = await resolveOverdue();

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

  if (total > 0) console.log(`reconciled ${total} overdue timer(s)`);
}
