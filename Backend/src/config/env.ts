import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters long"),
  REFRESH_SECRET: z.string().min(32, "REFRESH_SECRET must be at least 32 characters long"),
  CSRF_SECRET: z.string().min(32, "CSRF_SECRET must be at least 32 characters long"),
  SEED_CUSTOMER_PASSWORD: z.string().min(12, "SEED_CUSTOMER_PASSWORD must be at least 12 characters"),
  SEED_STAFF_PASSWORD: z.string().min(12, "SEED_STAFF_PASSWORD must be at least 12 characters"),
  SIMULATED_PAYMENT_MODE: z.enum(["auto_paid", "auto_fail"]).default("auto_paid"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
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