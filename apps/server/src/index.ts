import { buildApp } from "./app";
import { env } from "./lib/env";
import { initSocket } from "./lib/socket";
import { startWorkers } from "./workers";
import { reconcile, startReconcileSweep } from "./reconcile";
import { ensureWorld } from "./services/worldgen";
import { ensureUpcomingEvents } from "./services/events";

async function main() {
  const app = await buildApp();

  await ensureWorld();
  // keep the public event cadence alive from the very first boot
  await ensureUpcomingEvents().catch((err) => console.error("ensure events failed", err));

  // One process, two roles (Doc 01 §4): API + workers, split-ready
  startWorkers();

  await app.listen({ port: env.PORT, host: env.HOST });
  initSocket(app.server);

  // Redis is a scheduler; Postgres is the truth (Doc 01 §10.6)
  await reconcile();
  // safety net for the commit-then-schedule gap (lost jobs resolve within ~60s)
  startReconcileSweep();

  console.log(`Warband server on :${env.PORT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
