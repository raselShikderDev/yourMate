import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  // The env module validates and exits on missing required vars, so seed the
  // base configuration the same way database-selection.test.ts does.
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

describe("payment provider selection", () => {
  it("defaults to the simulated provider when no gateway is configured", async () => {
    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    expect(paymentProvider.name).toBe("simulated");
  });

  it("selects the stripe provider when configured with a secret key", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    expect(paymentProvider.name).toBe("stripe");
  });

  it("falls back to simulated when stripe is requested without a secret key", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    expect(paymentProvider.name).toBe("simulated");
  });
});

describe("simulated provider", () => {
  it("settles the payment synchronously in auto_paid mode", async () => {
    vi.stubEnv("SIMULATED_PAYMENT_MODE", "auto_paid");
    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    const result = await paymentProvider.createPayment({
      orderId: "order-1",
      amountCents: 3700,
      currency: "usd",
    });
    expect(result).toMatchObject({
      provider: "simulated",
      status: "paid",
    });
    expect(result.transactionId).toMatch(/^sim_/);
  });

  it("fails the payment synchronously in auto_fail mode", async () => {
    vi.stubEnv("SIMULATED_PAYMENT_MODE", "auto_fail");
    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    const result = await paymentProvider.createPayment({
      orderId: "order-1",
      amountCents: 3700,
      currency: "usd",
    });
    expect(result.status).toBe("failed");
  });
});

describe("stripe provider", () => {
  function stubFetch(payload: unknown, init?: { ok?: boolean; status?: number }) {
    return vi.fn().mockResolvedValue({
      ok: init?.ok ?? true,
      status: init?.status ?? 200,
      json: async () => payload,
    });
  }
  it("creates a payment intent and reports it as pending confirmation", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    const fetchMock = stubFetch({ id: "pi_123", client_secret: "pi_123_secret", status: "requires_payment_method" });
    vi.stubGlobal("fetch", fetchMock);

    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    const result = await paymentProvider.createPayment({
      orderId: "order-1",
      amountCents: 3700,
      currency: "usd",
    });

    expect(paymentProvider.name).toBe("stripe");
    expect(result).toMatchObject({
      provider: "stripe",
      status: "pending",
      transactionId: "pi_123",
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.stripe.com/v1/payment_intents");
    expect(String(init?.body)).toContain("amount=3700");
    expect(String(init?.body)).toContain("currency=usd");
  });

  it("throws when the gateway rejects the intent", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubGlobal("fetch", stubFetch({ error: { message: "card declined" } }, { ok: false, status: 402 }));

    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    await expect(
      paymentProvider.createPayment({ orderId: "order-1", amountCents: 3700, currency: "usd" }),
    ).rejects.toThrow(/card declined/);
  });

  it("verifies a valid webhook signature and extracts the payment intent", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
    const { paymentProvider } = await import("../../src/lib/payments/provider.js");

    const payload = JSON.stringify({
      type: "payment_intent.succeeded",
      data: { object: { id: "pi_123", status: "succeeded" } },
    });
    // Build a valid signature header using node crypto with the test secret.
    const { createHmac } = await import("node:crypto");
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", "whsec_test")
      .update(`${timestamp}.${payload}`)
      .digest("hex");
    const header = `t=${timestamp},v1=${signature}`;

    const verified = (paymentProvider as unknown as {
      verifyWebhook: (raw: string, sig: string) => { id: string; succeeded: boolean };
    }).verifyWebhook(payload, header);

    expect(verified).toEqual({ id: "pi_123", succeeded: true });
  });

  it("rejects a webhook signature signed with a different secret", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
    const { paymentProvider } = await import("../../src/lib/payments/provider.js");

    const payload = JSON.stringify({
      type: "payment_intent.succeeded",
      data: { object: { id: "pi_123", status: "succeeded" } },
    });
    const { createHmac } = await import("node:crypto");
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", "whsec_wrong")
      .update(`${timestamp}.${payload}`)
      .digest("hex");

    expect(() =>
      (paymentProvider as unknown as {
        verifyWebhook: (raw: string, sig: string) => unknown;
      }).verifyWebhook(payload, `t=${timestamp},v1=${signature}`),
    ).toThrow(/signature/i);
  });

  it("issues a refund through the gateway", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    const fetchMock = stubFetch({ id: "re_123", status: "succeeded" });
    vi.stubGlobal("fetch", fetchMock);

    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    const stripe = paymentProvider as typeof paymentProvider & {
      refund?: (input: { transactionId: string; amountCents?: number }) => Promise<{ provider: string; refunded: boolean; refundId: string }>;
    };
    expect(typeof stripe.refund).toBe("function");

    const result = await stripe.refund!({ transactionId: "pi_123", amountCents: 1000 });
    expect(result).toMatchObject({ provider: "stripe", refunded: true, refundId: "re_123" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.stripe.com/v1/refunds");
    expect(String(init?.body)).toContain("payment_intent=pi_123");
    expect(String(init?.body)).toContain("amount=1000");
  });

  it("throws when the gateway rejects the refund", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stripe");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubGlobal("fetch", stubFetch({ error: { message: "already refunded" } }, { ok: false, status: 400 }));

    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    const stripe = paymentProvider as typeof paymentProvider & {
      refund?: (input: { transactionId: string; amountCents?: number }) => Promise<unknown>;
    };
    await expect(stripe.refund!({ transactionId: "pi_123" })).rejects.toThrow(/already refunded/);
  });
});

describe("simulated provider refund", () => {
  it("refunds synchronously", async () => {
    const { paymentProvider } = await import("../../src/lib/payments/provider.js");
    const sim = paymentProvider as typeof paymentProvider & {
      refund?: (input: { transactionId: string; amountCents?: number }) => Promise<{ provider: string; refunded: boolean; refundId: string }>;
    };
    expect(typeof sim.refund).toBe("function");
    const result = await sim.refund!({ transactionId: "sim_paid_order_1000" });
    expect(result).toMatchObject({ provider: "simulated", refunded: true });
    expect(result.refundId).toMatch(/^sim_refund_/);
  });
});
