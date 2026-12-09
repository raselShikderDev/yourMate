import { Prisma, Role, type RefreshSession, type User } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

/**
 * Look a user up by email, normalizing to lowercase first.
 *
 * Emails are lowercased on write (auth/schemas.ts), so stored values are
 * already lowercase; normalizing here too makes lookups tolerant of any
 * mixed-case value that predates that guarantee. This is the Prisma-compatible
 * way to get case-insensitive behavior — a `lower(email)` DB index would break
 * `upsert`'s `ON CONFLICT (email)` conflict target (raw-column index required).
 */
export function findUserByEmail(email: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
}

export function findUserById(id: string): Promise<User | null> {
  return prisma.user.findUnique({ where: { id } });
}

export function createCustomer(data: {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
}): Promise<User> {
  return prisma.user.create({
    data: { ...data, role: Role.CUSTOMER },
  });
}

export function createRefreshSession(data: {
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
}): Promise<RefreshSession> {
  return prisma.refreshSession.create({ data });
}

export function findRefreshSession(tokenHash: string): Promise<
  (RefreshSession & { user: User }) | null
> {
  return prisma.refreshSession.findUnique({
    where: { tokenHash },
    include: { user: true },
  });
}

export async function rotateRefreshSession(
  session: RefreshSession,
  nextTokenHash: string,
  expiresAt: Date,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const result = await tx.refreshSession.updateMany({
      where: {
        id: session.id,
        isRevoked: false,
        expiresAt: { gt: new Date() },
      },
      data: { isRevoked: true },
    });

    if (result.count !== 1) return false;

    await tx.refreshSession.create({
      data: {
        userId: session.userId,
        tokenHash: nextTokenHash,
        familyId: session.familyId,
        expiresAt,
      },
    });
    return true;
  });
}

export async function revokeFamily(familyId: string): Promise<void> {
  await prisma.refreshSession.updateMany({
    where: { familyId, isRevoked: false },
    data: { isRevoked: true },
  });
}

export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}