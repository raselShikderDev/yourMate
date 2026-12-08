import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("DATABASE_URL", "postgresql://localhost/legacy");
  vi.stubEnv("NEON_DATABASE_URL", "postgresql://localhost/neon");
  vi.stubEnv("REDIS_URL", "redis://localhost");
  vi.stubEnv("JWT_SECRET", "x".repeat(32));
  vi.stubEnv("REFRESH_SECRET", "x".repeat(32));
  vi.stubEnv("CSRF_SECRET", "x".repeat(32));
  vi.stubEnv("SEED_CUSTOMER_PASSWORD", "x".repeat(12));
  vi.stubEnv("SEED_STAFF_PASSWORD", "x".repeat(12));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("database selection", () => {
  it("prefers the connected Neon database", async () => {
    const { databaseUrl } = await import("../../src/config/env.js");
    expect(databaseUrl).toBe("postgresql://localhost/neon");
  });

  it("keeps tests on their explicitly configured database", async () => {
    vi.stubEnv("NODE_ENV", "test");
    const { databaseUrl } = await import("../../src/config/env.js");
    expect(databaseUrl).toBe("postgresql://localhost/legacy");
  });

  it("supports existing local DATABASE_URL configurations", async () => {
    vi.stubEnv("NEON_DATABASE_URL", undefined);
    const { databaseUrl } = await import("../../src/config/env.js");
    expect(databaseUrl).toBe("postgresql://localhost/legacy");
  });
});
