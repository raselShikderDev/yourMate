// Prisma 7 configuration. Replaces the datasource url/directUrl properties
// that used to live in schema.prisma.
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "bun prisma/seed.ts",
  },
  datasource: {
    // The CLI (migrate, db seed) connects through this. Neon's pooled endpoint
    // (PgBouncer, transaction mode) drops long-running batch connections, so
    // point the CLI at the direct/unpooled URL. Falls back to DATABASE_URL for
    // local Docker, where there is no pooling.
    url: env("DATABASE_URL_UNPOOLED") ?? env("DATABASE_URL"),
  },
});
