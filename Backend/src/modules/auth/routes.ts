import { Role } from "@prisma/client";
import type { CookieOptions } from "express";
import { Router } from "express";
import { env } from "../../config/env.js";
import { requireAuth } from "../../middleware/auth.js";
import { requireCsrf } from "../../middleware/csrf.js";
import { limitLogin } from "../../middleware/rate-limit.js";
import { validate } from "../../middleware/validate.js";
import {
  getProfile,
  login,
  logout,
  refresh,
  register,
  type IssuedSession,
} from "./service.js";
import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from "./schemas.js";

export const authRoutes = Router();

const secure = env.NODE_ENV === "production";
const commonCookieOptions: CookieOptions = {
  secure,
  sameSite: "lax",
};

function setSessionCookies(
  res: Parameters<typeof setCookies>[0],
  session: IssuedSession,
): void {
  res.cookie("access_token", session.accessToken, {
    ...commonCookieOptions,
    httpOnly: true,
    path: "/",
    maxAge: 15 * 60 * 1000,
  });
  res.cookie("refresh_token", session.refreshToken, {
    ...commonCookieOptions,
    httpOnly: true,
    path: "/api/v1/auth",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
  res.cookie("csrf_token", session.csrfToken, {
    ...commonCookieOptions,
    httpOnly: false,
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function setCookies(
  res: import("express").Response,
  session: IssuedSession,
): void {
  setSessionCookies(res, session);
}

function clearCookies(res: import("express").Response): void {
  res.clearCookie("access_token", {
    ...commonCookieOptions,
    httpOnly: true,
    path: "/",
  });
  res.clearCookie("refresh_token", {
    ...commonCookieOptions,
    httpOnly: true,
    path: "/api/v1/auth",
  });
  res.clearCookie("csrf_token", {
    ...commonCookieOptions,
    path: "/",
  });
}

authRoutes.post("/register", validate(registerSchema), async (_req, res) => {
  const input = res.locals.validated.body as RegisterInput;
  const session = await register(input);
  setCookies(res, session);
  res.status(201).json({ user: session.user });
});

authRoutes.post("/login", limitLogin, validate(loginSchema), async (req, res) => {
  const input = res.locals.validated.body as LoginInput;
  const guestToken: unknown = req.cookies?.cart_token;

  const session = await login(
    input,
    typeof guestToken === "string" ? guestToken : undefined,
  );

  setCookies(res, session);

  // Matching cookie attributes are important when expiring the guest token.
  // Staff login leaves the guest cart untouched.
  if (session.user.role === Role.CUSTOMER) {
    res.clearCookie("cart_token", {
      ...commonCookieOptions,
      httpOnly: true,
      path: "/",
    });
  }

  res.status(200).json({ user: session.user });
});

authRoutes.post("/refresh", requireCsrf, async (req, res) => {
  const token: unknown = req.cookies?.refresh_token;
  const session = await refresh(typeof token === "string" ? token : undefined);
  setCookies(res, session);
  res.status(200).json({ user: session.user });
});

authRoutes.post("/logout", requireCsrf, async (req, res) => {
  const token: unknown = req.cookies?.refresh_token;
  await logout(typeof token === "string" ? token : undefined);
  clearCookies(res);
  res.status(204).end();
});

authRoutes.get("/me", requireAuth, async (_req, res) => {
  const principal = res.locals.auth as { userId: string };
  res.status(200).json({ user: await getProfile(principal.userId) });
});