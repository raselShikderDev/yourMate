import type { RequestHandler } from "express";
import { jwtVerify } from "jose";
import { Role } from "@prisma/client";
import { ForbiddenError, UnauthorizedError } from "../lib/errors.js";
import { env } from "../config/env.js";

export type AuthPrincipal = {
  userId: string;
  role: Role;
};

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token: unknown = req.cookies?.access_token;
  if (typeof token !== "string") {
    next(new UnauthorizedError());
    return;
  }

  try {
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(env.JWT_SECRET),
      {
        algorithms: ["HS256"],
        issuer: "yourMate",
        audience: "yourMate-api",
      },
    );

    if (
      !payload.sub ||
      (payload.role !== Role.CUSTOMER && payload.role !== Role.STAFF)
    ) {
      throw new Error("Invalid access token claims");
    }

    res.locals.auth = {
      userId: payload.sub,
      role: payload.role,
    } satisfies AuthPrincipal;
    next();
  } catch {
    next(new UnauthorizedError("Access token is invalid or expired"));
  }
};

export const requireCustomer: RequestHandler = (_req, res, next) => {
  const principal: AuthPrincipal | undefined = res.locals.auth;
  if (!principal) {
    next(new UnauthorizedError());
  } else if (principal.role !== Role.CUSTOMER) {
    next(new ForbiddenError("Customer access is required"));
  } else {
    next();
  }
};

export const requireStaff: RequestHandler = (_req, res, next) => {
  const principal: AuthPrincipal | undefined = res.locals.auth;
  if (!principal) {
    next(new UnauthorizedError());
  } else if (principal.role !== Role.STAFF) {
    next(new ForbiddenError("Staff access is required"));
  } else {
    next();
  }
};