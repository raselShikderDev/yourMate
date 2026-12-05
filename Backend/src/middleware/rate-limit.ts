import type { RequestHandler } from "express";
import { ProblemError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { redis } from "../lib/redis.js";

export const limitLogin: RequestHandler = async (req, res, next) => {
  const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
  const windowId = Math.floor(Date.now() / 60_000);
  const key = `yourMate:login:${ip}:${windowId}`;

  try {
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 65);

    if (count > 5) {
      res.setHeader("Retry-After", String(60 - (Math.floor(Date.now() / 1000) % 60)));
      next(new ProblemError({
        status: 429,
        title: "Too Many Requests",
        detail: "Too many login attempts; try again shortly",
      }));
      return;
    }
  } catch (error) {
    logger.warn({ err: error, ip }, "Login rate limit unavailable; failing open");
  }

  next();
};