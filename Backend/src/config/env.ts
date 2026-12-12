import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).optional(),
  NEON_DATABASE_URL: z.string().min(1).optional(),
  DATABASE_URL_UNPOOLED: z.string().min(1).optional(),
  NEON_REALTIME_URL: z.string().min(1).optional(),
  NEON_REALTIME_SECRET: z.string().min(1).optional(),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters long"),
  REFRESH_SECRET: z.string().min(32, "REFRESH_SECRET must be at least 32 characters long"),
  CSRF_SECRET: z.string().min(32, "CSRF_SECRET must be at least 32 characters long"),
  SEED_CUSTOMER_PASSWORD: z.string().min(12, "SEED_CUSTOMER_PASSWORD must be at least 12 characters"),
  SEED_STAFF_PASSWORD: z.string().min(12, "SEED_STAFF_PASSWORD must be at least 12 characters"),
  // The elevated back-office accounts are optional so the required-seed schema
  // stays compatible with existing environments/tests that do not define them;
  // the seed creates those accounts only when their passwords are provided.
  SEED_ADMIN_PASSWORD: z.string().min(12, "SEED_ADMIN_PASSWORD must be at least 12 characters").optional(),
  SEED_SUPER_ADMIN_PASSWORD: z.string().min(12, "SEED_SUPER_ADMIN_PASSWORD must be at least 12 characters").optional(),
  // Real super-admin owner credentials. When set, the seed provisions the
  // SUPER_ADMIN account with this email + password so the owner can sign in via
  // the normal password path. The demo (one-click) admin is always seeded
  // automatically with an unknown password hash.
  SUPER_ADMIN_EMAIL: z.string().email("SUPER_ADMIN_EMAIL must be a valid email address").optional(),
  SUPER_ADMIN_PASSWORD: z.string().min(12, "SUPER_ADMIN_PASSWORD must be at least 12 characters").optional(),
  SIMULATED_PAYMENT_MODE: z.enum(["auto_paid", "auto_fail"]).default("auto_paid"),
  // Real payment gateway. When PAYMENT_PROVIDER is "stripe" and a secret key
  // is present, checkout charges through Stripe; otherwise the simulated
  // provider settles payments synchronously (no credentials required).
  PAYMENT_PROVIDER: z.enum(["simulated", "stripe"]).default("simulated"),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  STRIPE_API_BASE: z.string().url().default("https://api.stripe.com/v1"),
  // Transactional email. When SMTP_HOST and MAIL_FROM are set, order
  // confirmations and status changes are sent via SMTP; otherwise they are
  // logged to the console (no credentials required).
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65_535).default(587),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASSWORD: z.string().min(1).optional(),
  SMTP_SECURE: z.coerce.boolean().default(false),
  MAIL_FROM: z.string().min(1).optional(),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
}).superRefine((values, context) => {
  if (values.NODE_ENV === "test" ? !values.DATABASE_URL : !values.NEON_DATABASE_URL && !values.DATABASE_URL) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["DATABASE_URL"],
      message: values.NODE_ENV === "test"
        ? "DATABASE_URL is required in test mode"
        : "NEON_DATABASE_URL or DATABASE_URL is required",
    });
  }
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error("❌ Invalid environment variables:", JSON.stringify(result.error.format(), null, 2));
    process.exit(1);
  }
  return result.data;
}

export const env = loadEnv();
export const databaseUrl = (env.NODE_ENV === "test"
  ? env.DATABASE_URL
  : env.NEON_DATABASE_URL ?? env.DATABASE_URL)!;

/**
 * Direct (unpooled) database URL for tools and batch jobs that do many
 * sequential round-trips (Prisma Migrate, the seed). Neon's pooled endpoint
 * (PgBouncer in transaction mode) can drop such connections mid-run, which
 * Prisma reports as P1001 even though the compute is up. Falls back to the
 * pooled URL when no unpooled URL is configured (e.g. local Docker).
 */
export const directDatabaseUrl = (env.DATABASE_URL_UNPOOLED
  ?? env.DATABASE_URL)!;

/** Database name from DATABASE_URL, needed by Neon Realtime's `db` option. */
export function realtimeDbName(): string {
  const url = new URL(databaseUrl);
  const dbName = url.pathname.replace(/^\//, "");
  if (!dbName) {
    throw new Error("Could not determine database name from DATABASE_URL");
  }
  return dbName;
}
