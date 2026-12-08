import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { logger } from "./logger.js";
import { databaseUrl, env } from "../config/env.js";

declare global {
  // eslint-disable-next-line no-var
  var __yourMate_prisma__: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  // Prisma 7 requires a driver adapter instead of datasourceUrl. The app
  // connects through the pooled DATABASE_URL; Neon's pooled endpoint (PgBouncer)
  // keeps connection counts low. Migrations/seed use the direct URL via
  // prisma7.config.ts.
  const adapter = new PrismaPg({
    connectionString: databaseUrl,
    max: env.NODE_ENV === "test" ? 5 : 10,
  });

  const client = new PrismaClient({
    adapter,
    log:
      env.NODE_ENV === "development"
        ? [
          { emit: "event", level: "query" },
          { emit: "event", level: "error" },
          { emit: "event", level: "info" },
          { emit: "event", level: "warn" },
        ]
        : [{ emit: "event", level: "error" }],
  });

  if (env.NODE_ENV === "development") {
    client.$on("query", (e: { query: string; params: string; duration: number }) => {
      logger.debug({ query: e.query, durationMs: e.duration }, "Database query executed");
    });
  }

  client.$on("error", (e: { message: string }) => {
    logger.error({ error: e.message }, "Prisma database error encountered");
  });

  return client;
}

export const prisma = global.__yourMate_prisma__ ?? createPrismaClient();

if (env.NODE_ENV !== "production") {
  global.__yourMate_prisma__ = prisma;
}

export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    logger.error({ err: error }, "Database health check failed");
    return false;
  }
}
