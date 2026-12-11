import { randomBytes } from "node:crypto";
import { Role } from "@prisma/client";
import type { CookieOptions } from "express";
import { Router } from "express";
import { env } from "../../config/env.js";
import { requireAuth } from "../../middleware/auth.js";
import { requireCsrf } from "../../middleware/csrf.js";
import { limitLogin } from "../../middleware/rate-limit.js";
import { validate } from "../../middleware/validate.js";
import {
  demoLogin,
  disableMfa,
  enableMfa,
  getProfile,
  login,
  logout,
  refresh,
  register,
  setupMfa,
  verifyMfaLogin,
  type IssuedSession,
} from "./service.js";
import {
  demoLoginSchema,
  loginSchema,
  mfaDisableSchema,
  mfaVerifyCodeSchema,
  mfaVerifySchema,
  registerSchema,
  type DemoLoginInput,
  type LoginInput,
  type MfaVerifyInput,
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

/**
 * An MFA challenge deliberately issues no session (no access/refresh token).
 * It still must hand the client a fresh CSRF token, though: logout (and any
 * prior expiry) has already cleared the old one, and POST /auth/mfa/verify is
 * CSRF-protected (double-submit). Without this the challenge deadlocks — the
 * client can never present the token the verify endpoint requires.
 */
function setChallengeCookies(
  res: Parameters<typeof setCookies>[0],
): void {
  res.cookie("csrf_token", randomBytes(32).toString("base64url"), {
    ...commonCookieOptions,
    path: "/",
    maxAge: 5 * 60 * 1000,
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

  const result = await login(
    input,
    typeof guestToken === "string" ? guestToken : undefined,
  );

  // An MFA-enabled account gets a short-lived challenge instead of a session;
  // it completes sign-in at /auth/mfa/verify. The challenge must still issue a
  // CSRF cookie so the verify POST can satisfy requireCsrf.
  if (result.status === "mfa_required") {
    setChallengeCookies(res);
    return res.status(200).json({ mfaRequired: true, challengeToken: result.challengeToken });
  }

  setCookies(res, result.session);

  // Matching cookie attributes are important when expiring the guest token.
  // Staff login leaves the guest cart untouched.
  if (result.session.user.role === Role.CUSTOMER) {
    res.clearCookie("cart_token", {
      ...commonCookieOptions,
      httpOnly: true,
      path: "/",
    });
  }

  return res.status(200).json({ user: result.session.user });
});

// TODO: gate this behind a superadmin on/off toggle (always-on for now).
// No requireCsrf here: a first-time visitor has no csrf_token cookie yet, so a
// double-submit check would always fail. The endpoint only issues fresh cookies.
authRoutes.post("/demo", limitLogin, validate(demoLoginSchema), async (_req, res) => {
  const input = res.locals.validated.body as DemoLoginInput;
  const session = await demoLogin(input.role);
  setCookies(res, session);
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

// MFA: complete a login challenged for a second factor.
authRoutes.post("/mfa/verify", limitLogin, requireCsrf, validate(mfaVerifySchema), async (req, res) => {
  const input = res.locals.validated.body as MfaVerifyInput;
  const guestToken: unknown = req.cookies?.cart_token;
  const session = await verifyMfaLogin(
    input,
    typeof guestToken === "string" ? guestToken : undefined,
  );
  setCookies(res, session);
  if (session.user.role === Role.CUSTOMER) {
    res.clearCookie("cart_token", {
      ...commonCookieOptions,
      httpOnly: true,
      path: "/",
    });
  }
  res.status(200).json({ user: session.user });
});

// MFA: generate a secret for the signed-in user (not yet active).
authRoutes.post("/mfa/setup", requireAuth, requireCsrf, async (req, res) => {
  const principal = res.locals.auth as { userId: string };
  const { secret } = await setupMfa(principal.userId);
  res.status(200).json({ secret });
});

// MFA: confirm a code to activate MFA, returning one-time recovery codes.
authRoutes.post("/mfa/enable", requireAuth, requireCsrf, validate(mfaVerifyCodeSchema), async (req, res) => {
  const principal = res.locals.auth as { userId: string };
  const { code } = res.locals.validated.body as { code: string };
  const result = await enableMfa(principal.userId, code);
  res.status(200).json(result);
});

// MFA: turn MFA off (requires the current password).
authRoutes.post("/mfa/disable", requireAuth, requireCsrf, validate(mfaDisableSchema), async (req, res) => {
  const principal = res.locals.auth as { userId: string };
  const { password } = res.locals.validated.body as { password: string };
  await disableMfa(principal.userId, password);
  res.status(200).json({ mfaEnabled: false });
});

authRoutes.get("/me", requireAuth, async (_req, res) => {
  const principal = res.locals.auth as { userId: string };
  res.status(200).json({ user: await getProfile(principal.userId) });
});