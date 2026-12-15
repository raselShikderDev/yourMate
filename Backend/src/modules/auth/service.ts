import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Role, type User } from "@prisma/client";
import { SignJWT, jwtVerify } from "jose";
import { env } from "../../config/env.js";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from "../../lib/errors.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { prisma } from "../../lib/prisma.js";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  verifyRecoveryCode,
  verifyTotp,
} from "./totp.js";
import { mergeGuestCart } from "../cart/service.js";
import {
  createCustomer,
  createRefreshSession,
  findRefreshSession,
  findUserByEmail,
  findUserById,
  isUniqueConstraintError,
  revokeFamily,
  rotateRefreshSession,
} from "./repository.js";
import type { DemoLoginInput, LoginInput, MfaVerifyInput, RegisterInput } from "./schemas.js";

const refreshLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const signingKey = new TextEncoder().encode(env.JWT_SECRET);

export type PublicUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  mfaEnabled: boolean;
};

export type IssuedSession = {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
};

export function publicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    mfaEnabled: user.mfaEnabled,
  };
}

function newRefreshToken(): string {
  return randomBytes(32).toString("base64url");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function signAccessToken(user: User): Promise<string> {
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("yourMate")
    .setAudience("yourMate-api")
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(signingKey);
}

async function issueSession(user: User): Promise<IssuedSession> {
  const refreshToken = newRefreshToken();

  await createRefreshSession({
    userId: user.id,
    familyId: randomUUID(),
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + refreshLifetimeMs),
  });

  return {
    user: publicUser(user),
    accessToken: await signAccessToken(user),
    refreshToken,
    csrfToken: randomBytes(32).toString("base64url"),
  };
}

export async function register(input: RegisterInput): Promise<IssuedSession> {
  const passwordHash = await hashPassword(input.password, {
    algorithm: "argon2id",
  });

  try {
    const user = await createCustomer({
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
    });

    return issueSession(user);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError("An account with this email already exists");
    }
    throw error;
  }
}

/**
 * Sign in as a shared demo account for the given role. Backs the "try it"
 * buttons on the storefront login page. The demo accounts are seeded by email;
 * they must be active and MFA-free so the button always yields a session.
 */
export async function demoLogin(role: DemoLoginInput["role"]): Promise<IssuedSession> {
  const email = {
    CUSTOMER: "customer@yourMate.test",
    STAFF: "staff@yourMate.test",
    ADMIN: "admin@yourMate.test",
    SUPER_ADMIN: "superadmin@yourMate.test",
  }[role];
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.suspended || user.mfaEnabled) {
    throw new NotFoundError("Demo account not available");
  }
  // Demo accounts are dedicated fixed-email rows (no password / real data), so
  // a role that drifted from the requested tier (e.g. a seeded ADMIN row later
  // re-roled to SUPER_ADMIN) would otherwise silently grant the wrong tier.
  // Self-heal the account to the requested role so the one-click sign-in always
  // yields the tier the caller picked and the dashboard label matches.
  if (user.role !== role) {
    await prisma.user.update({ where: { id: user.id }, data: { role } });
  }
  return issueSession({ ...user, role });
}

export type LoginResult =
  | { status: "authenticated"; session: IssuedSession }
  | { status: "mfa_required"; challengeToken: string };

/**
 * Which sign-in page the credentials were submitted from. The account role must
 * match: staff cannot sign in on the storefront page and customers cannot sign
 * in on the admin order-desk page.
 */
export type LoginPortal = "customer" | "staff";

/** Message telling the caller they are on the wrong sign-in page. */
function wrongPortalError(portal: LoginPortal): UnauthorizedError {
  return new UnauthorizedError(
    portal === "staff"
      ? "This is a customer account. Please sign in on the customer login page."
      : "This is a back-office account. Please sign in on the admin login page.",
  );
}

function portalMatches(portal: LoginPortal, role: Role): boolean {
  // The staff portal serves every back-office tier: STAFF, ADMIN and
  // SUPER_ADMIN all sign in on the admin order-desk page.
  return portal === "staff" ? role !== Role.CUSTOMER : role === Role.CUSTOMER;
}

/** Sign a short-lived, single-purpose MFA challenge token naming the user. */
async function signMfaChallenge(userId: string): Promise<string> {
  return new SignJWT({ purpose: "mfa" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("yourMate")
    .setAudience("yourMate-api")
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(signingKey);
}

/** Read the user id from an MFA challenge token, or throw if invalid. */
async function readMfaChallenge(token: string): Promise<string> {
  try {
    const { payload } = await jwtVerify(token, signingKey, {
      issuer: "yourMate",
      audience: "yourMate-api",
    });
    if (payload.purpose !== "mfa" || typeof payload.sub !== "string") {
      throw new Error("bad purpose");
    }
    return payload.sub;
  } catch {
    throw new UnauthorizedError("This sign-in request has expired. Please sign in again.");
  }
}

/**
 * Verify a password and either issue a session or, when the account has MFA
 * enabled, return a short-lived challenge the client must satisfy.
 */
export async function login(
  input: LoginInput,
  guestToken?: string,
): Promise<LoginResult> {
  const user = await findUserByEmail(input.email);

  if (!user || !(await verifyPassword(user.passwordHash, input.password))) {
    // For the env-configured SUPER_ADMIN owner, give a clear, actionable
    // message when the account cannot be found or the password does not match.
    // A missing account here means the owner was never provisioned (e.g. the
    // seed did not run in the deployment), not that the operator mistyped.
    if (
      input.portal === "staff" &&
      env.SUPER_ADMIN_EMAIL &&
      input.email.toLowerCase() === env.SUPER_ADMIN_EMAIL.toLowerCase()
    ) {
      throw new UnauthorizedError(
        "Super Admin sign-in failed. Check that SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are set and that the seed has run, then try again.",
      );
    }
    throw new UnauthorizedError("Invalid email or password");
  }

  // A suspended account cannot sign in at all.
  if (user.suspended) {
    throw new ForbiddenError("This account has been deactivated");
  }

  // Role/portal gate: staff cannot use the customer page, customers cannot use
  // the admin page. Password was already correct so this is an explicit redirect.
  if (!portalMatches(input.portal, user.role)) {
    throw wrongPortalError(input.portal);
  }

  if (user.mfaEnabled && user.totpSecret) {
    // Defer the guest-cart merge until the challenge is satisfied, so a
    // customer who abandons the MFA prompt is not silently logged in.
    return { status: "mfa_required", challengeToken: await signMfaChallenge(user.id) };
  }

  if (user.role === Role.CUSTOMER) {
    await mergeGuestCart(user.id, guestToken);
  }

  return { status: "authenticated", session: await issueSession(user) };
}

/**
 * Complete an MFA login: verify the TOTP code (or a recovery code) against the
 * challenge token's user and issue the session.
 */
export async function verifyMfaLogin(
  input: MfaVerifyInput,
  guestToken?: string,
): Promise<IssuedSession> {
  const userId = await readMfaChallenge(input.challengeToken);
  const user = await findUserById(userId);
  if (!user || !user.mfaEnabled || !user.totpSecret) {
    throw new UnauthorizedError("Multi-factor authentication is not active for this account");
  }

  // Same role/portal gate as the initial login — the challenge token carries
  // the user id but not the portal context, so we re-check it here.
  if (!portalMatches(input.portal, user.role)) {
    throw wrongPortalError(input.portal);
  }

  const totpValid = verifyTotp(user.totpSecret, input.code);
  if (!totpValid && !(await consumeRecoveryCode(user, input.code))) {
    throw new UnauthorizedError("Invalid authentication code");
  }

  if (user.role === Role.CUSTOMER) {
    await mergeGuestCart(user.id, guestToken);
  }

  return issueSession(user);
}

/** Check and burn a single recovery code. Returns false when none matches. */
async function consumeRecoveryCode(user: User, code: string): Promise<boolean> {
  const remaining: string[] = [];
  let matched = false;
  for (const hashed of user.recoveryCodes) {
    if (!matched && verifyRecoveryCode(code, hashed)) {
      matched = true;
    } else {
      remaining.push(hashed);
    }
  }
  if (!matched) return false;
  await prisma.user.update({
    where: { id: user.id },
    data: { recoveryCodes: remaining },
  });
  return true;
}

export async function refresh(token: string | undefined): Promise<IssuedSession> {
  if (!token) {
    throw new UnauthorizedError("Refresh token is missing");
  }

  const session = await findRefreshSession(hashToken(token));

  if (!session) {
    throw new UnauthorizedError("Refresh token is invalid");
  }

  if (session.isRevoked) {
    await revokeFamily(session.familyId);
    throw new UnauthorizedError(
      "Refresh token reuse detected; session family revoked",
    );
  }

  if (session.expiresAt <= new Date()) {
    throw new UnauthorizedError("Refresh token has expired");
  }

  const nextToken = newRefreshToken();
  const rotated = await rotateRefreshSession(
    session,
    hashToken(nextToken),
    new Date(Date.now() + refreshLifetimeMs),
  );

  if (!rotated) {
    await revokeFamily(session.familyId);
    throw new UnauthorizedError(
      "Refresh token reuse detected; session family revoked",
    );
  }

  return {
    user: publicUser(session.user),
    accessToken: await signAccessToken(session.user),
    refreshToken: nextToken,
    csrfToken: randomBytes(32).toString("base64url"),
  };
}

export async function logout(token: string | undefined): Promise<void> {
  if (!token) return;

  const session = await findRefreshSession(hashToken(token));
  if (session) {
    await revokeFamily(session.familyId);
  }
}

export async function getProfile(userId: string): Promise<PublicUser> {
  const user = await findUserById(userId);

  if (!user) {
    throw new UnauthorizedError("Account no longer exists");
  }

  return publicUser(user);
}

/**
 * Begin MFA enrollment: generate a secret for the signed-in user. The secret
 * is stored but not yet active; `enableMfa` activates it after the user proves
 * they can produce a valid code.
 */
export async function setupMfa(userId: string): Promise<{ secret: string }> {
  const secret = generateTotpSecret();
  await prisma.user.update({
    where: { id: userId },
    data: { totpSecret: secret, mfaEnabled: false },
  });
  return { secret };
}

/** Confirm a code to activate MFA and return one-time recovery codes. */
export async function enableMfa(
  userId: string,
  code: string,
): Promise<{ recoveryCodes: string[] }> {
  const user = await findUserById(userId);
  if (!user?.totpSecret) {
    throw new ConflictError("Start MFA setup before confirming it");
  }
  if (!verifyTotp(user.totpSecret, code)) {
    throw new UnauthorizedError("Invalid authentication code");
  }

  const recoveryCodes = generateRecoveryCodes();
  await prisma.user.update({
    where: { id: userId },
    data: {
      mfaEnabled: true,
      recoveryCodes: recoveryCodes.map(hashRecoveryCode),
    },
  });
  return { recoveryCodes };
}

/** Turn MFA off; requires the current password. */
export async function disableMfa(userId: string, password: string): Promise<void> {
  const user = await findUserById(userId);
  if (!user) throw new UnauthorizedError("Account no longer exists");
  if (!(await verifyPassword(user.passwordHash, password))) {
    throw new UnauthorizedError("Invalid email or password");
  }
  await prisma.user.update({
    where: { id: userId },
    data: { mfaEnabled: false, totpSecret: null, recoveryCodes: [] },
  });
}