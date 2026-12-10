import type { RequestHandler } from "express";
import { ProblemError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { redis } from "../lib/redis.js";

/**
 * Build a fixed-window per-IP rate limiter for a named bucket.
 *
 * Fails open: if Redis is unreachable the request proceeds (availability over
 * strictness), because a transient cache outage should not lock staff out of
 * the back office.
 */
export function limitByIp(bucket: string, max: number, windowSeconds: number): RequestHandler {
  return async (req, res, next) => {
    const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
    const windowId = Math.floor(Date.now() / (windowSeconds * 1000));
    const key = `yourMate:${bucket}:${ip}:${windowId}`;

    try {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, windowSeconds + 5);

      if (count > max) {
        const retryAfter = windowSeconds - (Math.floor(Date.now() / 1000) % windowSeconds);
        res.setHeader("Retry-After", String(retryAfter));
        next(new ProblemError({
          status: 429,
          title: "Too Many Requests",
          detail: "Too many requests; try again shortly",
        }));
        return;
      }
    } catch (error) {
      logger.warn({ err: error, ip, bucket }, "Rate limit unavailable; failing open");
    }

    next();
  };
}

/** Login attempts: 5 per minute per IP. */
export const limitLogin = limitByIp("login", 5, 60);

/**
 * Privileged, money- or access-changing admin writes. These mutate access
 * (roles, invites) or money config (settings, inventory), so a compromised or
 * runaway session must not be able to spam them.
 */
export const limitAdminWrite = limitByIp("admin-write", 30, 60);
