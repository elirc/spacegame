import { Queue } from "bullmq";
import { redisConnection } from "./redis";

export const GAME_QUEUE = "game";

export type GameJobName =
  | "build.complete"
  | "train.complete"
  | "command.arrive"
  | "command.return"
  | "trade.arrive"
  | "trade.return"
  | "event.start"
  | "event.end";

export interface GameJobData {
  /** BuildQueueItem / TrainQueueItem / Command id */
  entityId: string;
}

export const gameQueue = new Queue<GameJobData>(GAME_QUEUE, {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: 1000,
    removeOnFail: 5000,
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
  },
});

/**
 * Deterministic jobIds ("build.complete_<itemId>") make re-scheduling
 * idempotent: startup reconciliation can blindly re-add jobs and BullMQ
 * dedupes. (BullMQ forbids ":" in custom ids.)
 */
export const jobIdFor = (name: GameJobName, entityId: string) =>
  `${name}_${entityId}`;

export const scheduleGameJob = async (
  name: GameJobName,
  entityId: string,
  delayMs: number,
) => {
  const jobId = jobIdFor(name, entityId);
  await gameQueue.add(name, { entityId }, { delay: Math.max(0, delayMs), jobId });
  return jobId;
};

export const removeGameJob = async (jobId: string) => {
  const job = await gameQueue.getJob(jobId);
  if (job) await job.remove().catch(() => undefined);
};
