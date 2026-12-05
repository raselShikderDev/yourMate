import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

declare global {
  // eslint-disable-next-line no-var
  var __yourMate_redis__: Redis | undefined;
}

function createRedisClient(): Redis {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    lazyConnect: false,
  });

  client.on("connect", () => {
    logger.info("Connected to Redis successfully");
  });

  client.on("error", (err) => {
    logger.warn({ err }, "Redis connection warning/error");
  });

  return client;
}

export const redis = global.__yourMate_redis__ ?? createRedisClient();

if (env.NODE_ENV !== "production") {
  global.__yourMate_redis__ = redis;
}

export async function checkRedisConnection(): Promise<boolean> {
  try {
    const pong = await redis.ping();
    return pong === "PONG";
  } catch (error) {
    logger.warn({ err: error }, "Redis ping health check failed");
    return false;
  }
}