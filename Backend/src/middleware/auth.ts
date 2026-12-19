import type { RequestHandler } from "express";
import { jwtVerify } from "jose";
import { Role } from "@prisma/client";
import { ForbiddenError, UnauthorizedError } from "../lib/errors.js";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";

export type AuthPrincipal = {
  userId: string;
  role: Role;
};

/** Roles, ordered lowest -> highest tier. */
export const ROLE_TIERS: readonly Role[] = [
  Role.CUSTOMER,
  Role.STAFF,
  Role.ADMIN,
  Role.SUPER_ADMIN,
];

/**
 * Every role the token-claim check will accept. Extended to include the
 * back-office ADMIN and SUPER_ADMIN tiers.
 */
const KNOWN_ROLES: readonly Role[] = ROLE_TIERS;

function isKnownRole(value: unknown): value is Role {
  return typeof value === "string" && KNOWN_ROLES.includes(value as Role);
}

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

    if (!payload.sub || !isKnownRole(payload.role)) {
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

/**
 * Gate a route to one of the allowed roles by tier (not just an exact match).
 * Roles the caller lists explicitly are accepted, so a handler can express
 * "STAFF and above" by naming every tier it serves.
 */
export function requireRole(...allowed: Role[]): RequestHandler {
  if (allowed.length === 0) {
    throw new Error("requireRole() needs at least one allowed role");
  }

  const allowedSet = new Set<Role>(allowed);

  return (req, res, next) => {
    const principal: AuthPrincipal | undefined = res.locals.auth;
    if (!principal) {
      next(new UnauthorizedError());
    } else if (!allowedSet.has(principal.role)) {
      next(new ForbiddenError("You do not have access to this resource"));
    } else {
      next();
    }
  };
}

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

/** STAFF and above (the back-office tiers). */
export const requireStaff: RequestHandler = requireRole(
  Role.STAFF,
  Role.ADMIN,
  Role.SUPER_ADMIN,
);

/** ADMIN and above (catalog, people, money config, reporting, settings). */
export const requireAdmin: RequestHandler = requireRole(
  Role.ADMIN,
  Role.SUPER_ADMIN,
);

/** SUPER_ADMIN only (role assignment, deletion/PII erase, security config). */
export const requireSuperAdmin: RequestHandler = requireRole(Role.SUPER_ADMIN);

/**
 * Method-aware write-guard: GET/HEAD/OPTIONS pass through for any user;
 * every other method is rejected with 403 while the account is suspended.
 * Suspended users may still read data, but writes (POST/PUT/DELETE/PATCH)
 * are blocked with a clear message.
 */
export const requireUnsuspended: RequestHandler = async (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  const principal = res.locals.auth as AuthPrincipal | undefined;
  if (!principal) { next(new UnauthorizedError()); return; }
  const user = await prisma.user.findUnique({ where: { id: principal.userId }, select: { suspended: true } });
  if (!user) { next(new UnauthorizedError()); return; }
  if (user.suspended) next(new ForbiddenError("Your account is suspended. You can view data but cannot make changes."));
  else next();
};
