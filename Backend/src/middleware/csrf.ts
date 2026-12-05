import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { ForbiddenError } from "../lib/errors.js";

/**
 * Apply to unsafe endpoints authenticated with cookies. Login and registration
 * establish a session and therefore do not require a pre-existing CSRF cookie.
 */
export const requireCsrf: RequestHandler = (req, _res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }

  const cookie: unknown = req.cookies?.csrf_token;
  const header = req.get("X-CSRF-Token");

  if (
    typeof cookie !== "string" ||
    !header ||
    cookie.length === 0 ||
    cookie.length > 256 ||
    header.length > 256
  ) {
    next(new ForbiddenError("CSRF token is missing or invalid"));
    return;
  }

  const cookieBytes = Buffer.from(cookie, "utf8");
  const headerBytes = Buffer.from(header, "utf8");
  if (
    cookieBytes.length !== headerBytes.length ||
    !timingSafeEqual(cookieBytes, headerBytes)
  ) {
    next(new ForbiddenError("CSRF token is missing or invalid"));
    return;
  }

  next();
};