import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("DATABASE_URL", "postgresql://localhost/legacy");
  vi.stubEnv("REDIS_URL", "redis://localhost");
  vi.stubEnv("JWT_SECRET", "x".repeat(32));
  vi.stubEnv("REFRESH_SECRET", "x".repeat(32));
  vi.stubEnv("CSRF_SECRET", "x".repeat(32));
  vi.stubEnv("SEED_CUSTOMER_PASSWORD", "x".repeat(12));
  vi.stubEnv("SEED_STAFF_PASSWORD", "x".repeat(12));
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("email provider selection", () => {
  it("defaults to the console provider when SMTP is not configured", async () => {
    const { mailer } = await import("../../src/lib/email/mailer.js");
    expect(mailer.name).toBe("console");
  });

  it("selects the smtp provider when SMTP_HOST and credentials are set", async () => {
    vi.stubEnv("SMTP_HOST", "smtp.example.com");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_USER", "user");
    vi.stubEnv("SMTP_PASSWORD", "pass");
    vi.stubEnv("MAIL_FROM", "orders@example.com");
    const { mailer } = await import("../../src/lib/email/mailer.js");
    expect(mailer.name).toBe("smtp");
  });
});

describe("console mailer", () => {
  it("sends an order confirmation without throwing", async () => {
    const { mailer } = await import("../../src/lib/email/mailer.js");
    await expect(
      mailer.sendOrderConfirmation({
        to: "casey@example.com",
        orderNumber: "SM-100245",
        totalCents: 8_973,
        items: [{ productName: "Waypoint Daypack", quantity: 1, totalCents: 7_900 }],
      }),
    ).resolves.toBeUndefined();
  });

  it("sends a status-change notification without throwing", async () => {
    const { mailer } = await import("../../src/lib/email/mailer.js");
    await expect(
      mailer.sendOrderStatusChange({
        to: "casey@example.com",
        orderNumber: "SM-100245",
        status: "shipped",
      }),
    ).resolves.toBeUndefined();
  });
});

describe("order confirmation email content", () => {
  it("includes the order number, total, and line items in the body", async () => {
    const { buildOrderConfirmation } = await import("../../src/lib/email/templates.js");
    const email = buildOrderConfirmation({
      to: "casey@example.com",
      orderNumber: "SM-100245",
      totalCents: 8_973,
      items: [
        { productName: "Waypoint Daypack", quantity: 1, totalCents: 7_900 },
        { productName: "Trail Bottle", quantity: 2, totalCents: 1_073 },
      ],
    });
    expect(email.subject).toContain("SM-100245");
    expect(email.text).toContain("SM-100245");
    expect(email.text).toContain("$89.73");
    expect(email.text).toContain("Waypoint Daypack");
    expect(email.html).toContain("SM-100245");
  });

  it("formats money from integer cents", async () => {
    const { formatCents } = await import("../../src/lib/email/templates.js");
    expect(formatCents(0)).toBe("$0.00");
    expect(formatCents(5)).toBe("$0.05");
    expect(formatCents(1234)).toBe("$12.34");
  });
});
