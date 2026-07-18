import { Worker } from "bullmq";
import { GAME_QUEUE, type GameJobData, type GameJobName } from "../lib/queues";
import { redisConnection } from "../lib/redis";
import {
  handleBuildComplete,
  handleCommandArrive,
  handleCommandReturn,
  handleTradeArrive,
  handleTradeReturn,
  handleTrainComplete,
} from "./handlers";
import { handleEventEnd, handleEventStart } from "../services/events";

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
        case "trade.arrive":
          return handleTradeArrive(entityId);
        case "trade.return":
          return handleTradeReturn(entityId);
        case "event.start":
          return handleEventStart(entityId).then(() => undefined);
        case "event.end":
          return handleEventEnd(entityId).then(() => undefined);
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
