import IORedis from "ioredis";
import { env } from "./env";

/** BullMQ requires maxRetriesPerRequest: null. */
export const redisConnection = new IORedis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: false,
});
