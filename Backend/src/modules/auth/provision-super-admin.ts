import { Role } from "@prisma/client";
import { env } from "../../config/env.js";
import { hashPassword } from "../../lib/password.js";
import { prisma } from "../../lib/prisma.js";
import { logger } from "../../lib/logger.js";

/**
 * Provision the env-configured SUPER_ADMIN owner account at runtime.
 *
 * The seed (`prisma/seed.ts`) also creates this account, but the seed is a
 * manual step that does not run on the Vercel serverless build (buildCommand is
 * `prisma generate` only). Without this bootstrap, an account configured via
 * SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD would never exist in a deployed
 * environment, and login would fail with "Invalid email or password".
 *
 * Idempotent: only creates the account when it is missing, so it is safe to run
 * on every cold start. Never modifies an existing account's role or password.
 */
export async function provisionSuperAdmin(): Promise<void> {
  if (!env.SUPER_ADMIN_EMAIL || !env.SUPER_ADMIN_PASSWORD) {
    return;
  }

  const existing = await prisma.user.findUnique({
    where: { email: env.SUPER_ADMIN_EMAIL },
    select: { id: true, role: true },
  });

  if (existing) {
    if (existing.role !== Role.SUPER_ADMIN) {
      logger.warn(
        { email: env.SUPER_ADMIN_EMAIL, role: existing.role },
        "SUPER_ADMIN_EMAIL exists but is not a Super Admin; leaving it unchanged",
      );
    }
    return;
  }

  const passwordHash = await hashPassword(env.SUPER_ADMIN_PASSWORD);
  await prisma.user.create({
    data: {
      email: env.SUPER_ADMIN_EMAIL,
      passwordHash,
      role: Role.SUPER_ADMIN,
      firstName: "Riley",
      lastName: "Stone",
    },
  });
  logger.info({ email: env.SUPER_ADMIN_EMAIL }, "Provisioned SUPER_ADMIN owner account");
}
