import { createHmac } from "node:crypto";
import { randomUUID } from "node:crypto";
import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type Database = typeof import("../../src/lib/prisma.js").prisma;

let app: Express;
let db: Database | undefined;
let webhookSecret: string;

function database(): Database {
  if (!db) throw new Error("Test database was not initialized");
  return db;
}

function testDatabaseUrl(): string {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("Set TEST_DATABASE_URL to the isolated yourMate_test database");
  const parsed = new URL(value);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) || parsed.pathname !== "/yourMate_test") {
    throw new Error("Payment webhook tests require a PostgreSQL database named yourMate_test");
  }
  return value;
}

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = testDatabaseUrl();
  const redisUrl = process.env.TEST_REDIS_URL;
  if (!redisUrl || new URL(redisUrl).pathname !== "/15") {
    throw new Error("Set TEST_REDIS_URL to the isolated Redis database 15");
  }
  process.env.REDIS_URL = redisUrl;
  process.env.JWT_SECRET = randomUUID();
  process.env.REFRESH_SECRET = randomUUID();
  process.env.CSRF_SECRET = randomUUID();
  process.env.SEED_CUSTOMER_PASSWORD = randomUUID();
  process.env.SEED_STAFF_PASSWORD = randomUUID();

  // Force the stripe provider so the webhook route verifies signatures.
  webhookSecret = `whsec_${randomUUID()}`;
  process.env.PAYMENT_PROVIDER = "stripe";
  process.env.STRIPE_SECRET_KEY = `sk_test_${randomUUID()}`;
  process.env.STRIPE_WEBHOOK_SECRET = webhookSecret;

  ({ prisma: db } = await import("../../src/lib/prisma.js"));
  ({ app } = await import("../../src/app.js"));
  await database().$connect();
}, 20_000);

afterAll(async () => {
  await db?.$disconnect();
}, 20_000);

function sign(payload: string, secret: string, timestamp: number): string {
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

describe("payment webhook", () => {
  it("confirms a pending payment when the gateway reports success", async () => {
    const transactionId = `pi_${randomUUID()}`;
    const addressId = (await database().address.create({
      data: { fullName: "T", line1: "1 St", city: "C", state: "S", postalCode: "1", country: "US" },
    })).id;
    const order = await database().order.create({
      data: {
        orderNumber: `SM-${Math.floor(Math.random() * 1_000_000)}`,
        guestEmail: `${randomUUID()}@example.test`,
        shippingAddressId: addressId,
        subtotalCents: 1000,
        shippingCents: 0,
        totalCents: 1000,
        paymentRecords: {
          create: {
            amountCents: 1000,
            status: "PENDING",
            provider: "stripe",
            transactionId,
          },
        },
      },
      include: { paymentRecords: { select: { id: true } } },
    });
    const recordId = order.paymentRecords[0]!.id;

    const payload = JSON.stringify({
      type: "payment_intent.succeeded",
      data: { object: { id: transactionId, status: "succeeded" } },
    });
    const header = sign(payload, webhookSecret, Math.floor(Date.now() / 1000));

    const response = await request(app)
      .post("/api/v1/payments/webhook")
      .set("Stripe-Signature", header)
      .set("Content-Type", "application/json")
      .send(payload)
      .expect(200);

    expect(response.body).toMatchObject({ received: true, status: "PAID" });
    const refreshed = await database().paymentRecord.findUniqueOrThrow({
      where: { id: recordId },
      select: { status: true },
    });
    expect(refreshed.status).toBe("PAID");
  }, 20_000);

  it("rejects a webhook with a bad signature", async () => {
    const payload = JSON.stringify({
      type: "payment_intent.succeeded",
      data: { object: { id: "pi_missing", status: "succeeded" } },
    });
    const header = sign(payload, "whsec_wrong", Math.floor(Date.now() / 1000));

    await request(app)
      .post("/api/v1/payments/webhook")
      .set("Stripe-Signature", header)
      .set("Content-Type", "application/json")
      .send(payload)
      .expect(401);
  }, 20_000);
});
