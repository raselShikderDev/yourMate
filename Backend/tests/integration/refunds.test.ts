import { randomUUID } from "node:crypto";
import { OrderStatus, PaymentStatus, Role } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type Database = typeof import("../../src/lib/prisma.js").prisma;

let db: Database | undefined;
let orderNumber: string;
let orderId: string;
let paymentRecordId: string;
let shippingAddressId: string;
let staffUserId: string;

function database(): Database {
  if (!db) throw new Error("Test database was not initialized");
  return db;
}

function testDatabaseUrl(): string {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("Set TEST_DATABASE_URL to the isolated yourMate_test database");
  const parsed = new URL(value);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) || parsed.pathname !== "/yourMate_test") {
    throw new Error("Refund tests require a PostgreSQL database named yourMate_test");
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
  process.env.SIMULATED_PAYMENT_MODE = "auto_paid";

  ({ prisma: db } = await import("../../src/lib/prisma.js"));
  await database().$connect();

  // A real staff user: order_status_history.changed_by_user_id is a FK to users.
  const staff = await database().user.create({
    data: {
      email: `${randomUUID()}@staff.example.test`,
      passwordHash: "x".repeat(64),
      firstName: "Refund",
      lastName: "Staff",
      role: Role.STAFF,
    },
  });
  staffUserId = staff.id;

  // Seed a completed order with a PAID (simulated) payment.
  const address = await database().address.create({
    data: { fullName: "Refund Tester", line1: "1 Way", city: "Austin", state: "TX", postalCode: "1", country: "US" },
  });
  shippingAddressId = address.id;
  orderNumber = `SM-${Math.floor(Math.random() * 1_000_000)}`;
  const order = await database().order.create({
    data: {
      orderNumber,
      guestEmail: `${randomUUID()}@example.test`,
      shippingAddressId,
      subtotalCents: 1000,
      shippingCents: 0,
      totalCents: 1000,
      status: OrderStatus.COMPLETED,
      paymentRecords: {
        create: {
          amountCents: 1000,
          status: PaymentStatus.PAID,
          provider: "simulated",
          transactionId: `sim_paid_refund_${randomUUID()}`,
        },
      },
    },
    include: { paymentRecords: { select: { id: true } } },
  });
  orderId = order.id;
  paymentRecordId = order.paymentRecords[0]!.id;
}, 20_000);

afterAll(async () => {
  try {
    if (db) {
      await db.orderStatusHistory.deleteMany({ where: { orderId } });
      await db.paymentRecord.deleteMany({ where: { id: paymentRecordId } });
      await db.order.deleteMany({ where: { id: orderId } });
      await db.address.deleteMany({ where: { id: shippingAddressId } });
      await db.user.deleteMany({ where: { id: staffUserId } });
    }
  } finally {
    await db?.$disconnect();
  }
}, 20_000);

describe("staff order refund", () => {
  it("refunds a completed order through the gateway and marks the payment REFUNDED", async () => {
    const { transitionStaffOrder } = await import("../../src/modules/orders/service.js");

    const actor = { userId: staffUserId, ip: "127.0.0.1" };
    const detail = await transitionStaffOrder(actor, {
      orderNumber,
      to: "refunded",
      reason: "Customer requested a return",
    });

    expect(detail.status).toBe("refunded");
    const record = await database().paymentRecord.findUniqueOrThrow({
      where: { id: paymentRecordId },
      select: { status: true },
    });
    expect(record.status).toBe("REFUNDED");
  }, 20_000);

  it("rejects refunding an order that is not completed", async () => {
    const { transitionStaffOrder } = await import("../../src/modules/orders/service.js");
    // The order is now refunded (terminal); a second refund is not allowed.
    const actor = { userId: staffUserId, ip: "127.0.0.1" };
    await expect(
      transitionStaffOrder(actor, { orderNumber, to: "refunded", reason: "retry" }),
    ).rejects.toMatchObject({ status: 409 });
  }, 20_000);
});
