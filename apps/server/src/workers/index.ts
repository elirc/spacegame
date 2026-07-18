import { Worker } from "bullmq";
import { GAME_QUEUE, type GameJobData, type GameJobName } from "../lib/queues";
import { redisConnection } from "../lib/redis";
import {
  handleBuildComplete,
  handleCommandArrive,
  handleCommandReturn,
  handleTrainComplete,
} from "./handlers";

/**
 * Single worker, concurrency 1 — deterministic same-tick ordering (Doc 01
 * §10.5) depends on serialized processing. Redis schedules; Postgres is truth.
 */
export function startWorkers() {
  const worker = new Worker<GameJobData>(
    GAME_QUEUE,
    async (job) => {
      const name = job.name as GameJobName;
      const { entityId } = job.data;
      switch (name) {
        case "build.complete":
          return handleBuildComplete(entityId);
        case "train.complete":
          return handleTrainComplete(entityId);
        case "command.arrive":
          return handleCommandArrive(entityId);
        case "command.return":
          return handleCommandReturn(entityId);
        default:
          console.warn("Unknown job", name);
      }
    },
    { connection: redisConnection, concurrency: 1 },
  );
  worker.on("failed", (job, err) => {
    console.error(`job ${job?.name}:${job?.data.entityId} failed`, err);
  });
  return worker;
}
