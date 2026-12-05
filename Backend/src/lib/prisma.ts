import { PrismaClient } from "@prisma/client";
import { logger } from "./logger.js";
import { env } from "../config/env.js";

declare global {
  // eslint-disable-next-line no-var
  var __yourMate_prisma__: PrismaClient | undefined;
}

function createPrismaClient(): PrismaClient {
  const client = new PrismaClient({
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
    // @ts-expect-error Prisma event typing
    client.$on("query", (e: { query: string; params: string; duration: number }) => {
      logger.debug({ query: e.query, durationMs: e.duration }, "Database query executed");
    });
  }

  // @ts-expect-error Prisma event typing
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