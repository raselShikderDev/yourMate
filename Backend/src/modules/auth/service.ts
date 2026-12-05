import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Role, type User } from "@prisma/client";
import { SignJWT } from "jose";
import { env } from "../../config/env.js";
import { ConflictError, UnauthorizedError } from "../../lib/errors.js";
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
import type { LoginInput, RegisterInput } from "./schemas.js";

const refreshLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const signingKey = new TextEncoder().encode(env.JWT_SECRET);

export type PublicUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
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
  const passwordHash = await Bun.password.hash(input.password, {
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

export async function login(
  input: LoginInput,
  guestToken?: string,
): Promise<IssuedSession> {
  const user = await findUserByEmail(input.email);

  if (!user || !(await Bun.password.verify(input.password, user.passwordHash))) {
    throw new UnauthorizedError("Invalid email or password");
  }

  if (user.role === Role.CUSTOMER) {
    await mergeGuestCart(user.id, guestToken);
  }

  return issueSession(user);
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