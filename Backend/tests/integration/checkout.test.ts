import { randomUUID } from "node:crypto";
import { MovementType, ProductStatus } from "@prisma/client";
import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createOpaqueToken, hashOpaqueToken } from "../../src/lib/ids.js";
import { guestCartScope } from "../../src/modules/cart/repository.js";

type Database = typeof import("../../src/lib/prisma.js").prisma;
type RedisClient = typeof import("../../src/lib/redis.js").redis;

const runId = randomUUID();
const fixtureIds = {
  categories: [] as string[],
  brands: [] as string[],
  products: [] as string[],
  warehouses: [] as string[],
  guestTokens: [] as string[],
  guestEmails: [] as string[],
};

let app: Express;
let db: Database | undefined;
let redis: RedisClient | undefined;

const address = {
  fullName: "Taylor Reed",
  line1: "45 Oak Avenue",
  city: "Madison",
  state: "WI",
  postalCode: "53703",
  country: "US",
};

function database(): Database {
  if (!db) throw new Error("Test database was not initialized");
  return db;
}

function testDatabaseUrl(): string {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("Set TEST_DATABASE_URL to the isolated yourMate_test database");
  const parsed = new URL(value);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) || parsed.pathname !== "/yourMate_test") {
    throw new Error("Checkout tests require a PostgreSQL database named yourMate_test");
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
  process.env.JWT_SECRET = createOpaqueToken();
  process.env.REFRESH_SECRET = createOpaqueToken();
  process.env.CSRF_SECRET = createOpaqueToken();
  process.env.SEED_CUSTOMER_PASSWORD = createOpaqueToken();
  process.env.SEED_STAFF_PASSWORD = createOpaqueToken();
  process.env.SIMULATED_PAYMENT_MODE = "auto_paid";

  ({ prisma: db } = await import("../../src/lib/prisma.js"));
  ({ redis } = await import("../../src/lib/redis.js"));
  ({ app } = await import("../../src/app.js"));
  await database().$connect();
}, 20_000);

afterAll(async () => {
  try {
    if (db) {
      await db.$transaction(async (tx) => {
        const orders = await tx.order.findMany({
          where: { guestEmail: { in: fixtureIds.guestEmails } },
          select: { id: true, shippingAddressId: true },
        });
        const orderIds = orders.map(({ id }) => id);
        await tx.inventoryMovement.deleteMany({
          where: { referenceType: "order", referenceId: { in: orderIds } },
        });
        await tx.order.deleteMany({ where: { id: { in: orderIds } } });
        await tx.address.deleteMany({
          where: { id: { in: orders.map(({ shippingAddressId }) => shippingAddressId) } },
        });

        const hashes = fixtureIds.guestTokens.map(hashOpaqueToken);
        await tx.idempotencyKey.deleteMany({
          where: { scope: { in: hashes.map(guestCartScope) } },
        });
        await tx.cartSession.deleteMany({ where: { cartTokenHash: { in: hashes } } });
        await tx.product.deleteMany({ where: { id: { in: fixtureIds.products } } });
        await tx.warehouse.deleteMany({ where: { id: { in: fixtureIds.warehouses } } });
        await tx.category.deleteMany({ where: { id: { in: fixtureIds.categories } } });
        await tx.brand.deleteMany({ where: { id: { in: fixtureIds.brands } } });
      }, { timeout: 10_000 });
    }
  } finally {
    redis?.disconnect();
    await db?.$disconnect();
  }
}, 20_000);

async function seedVariant(onHand: number) {
  const dbClient = database();
  const suffix = randomUUID();

  const category = await dbClient.category.create({
    data: { name: "Checkout accessories", slug: `checkout-category-${suffix}` },
  });
  fixtureIds.categories.push(category.id);

  const brand = await dbClient.brand.create({
    data: { name: "Checkout Workshop", slug: `checkout-brand-${suffix}` },
  });
  fixtureIds.brands.push(brand.id);

  const warehouse = await dbClient.warehouse.create({
    data: { code: `CHECKOUT-${suffix}`, name: "Checkout test warehouse" },
  });
  fixtureIds.warehouses.push(warehouse.id);

  const product = await dbClient.product.create({
    data: {
      name: "Trail bottle",
      slug: `trail-bottle-${suffix}`,
      description: "A steel bottle for the daily commute.",
      status: ProductStatus.ACTIVE,
      categoryId: category.id,
      brandId: brand.id,
    },
  });
  fixtureIds.products.push(product.id);

  return dbClient.productVariant.create({
    data: {
      productId: product.id,
      sku: `BOTTLE-${suffix}`,
      name: "Slate",
      priceCents: 3200,
      isDefault: true,
      inventoryLevels: { create: { warehouseId: warehouse.id, onHand } },
    },
  });
}

async function seedGuest(variantId?: string) {
  const token = createOpaqueToken();
  const csrf = createOpaqueToken();
  const email = `${runId}.${fixtureIds.guestEmails.length}@example.test`;
  fixtureIds.guestTokens.push(token);
  fixtureIds.guestEmails.push(email);

  await database().cartSession.create({
    data: {
      cartTokenHash: hashOpaqueToken(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      cart: {
        create: variantId ? { items: { create: { variantId, quantity: 1 } } } : {},
      },
    },
  });
  return { csrf, token, email };
}

function submit(
  guest: Awaited<ReturnType<typeof seedGuest>>,
  key: string,
  shippingMethod: "standard" | "express" = "standard",
  couponCode?: string,
) {
  return request(app)
    .post("/api/v1/store/checkout")
    .set("Cookie", `cart_token=${guest.token}; csrf_token=${guest.csrf}`)
    .set("X-CSRF-Token", guest.csrf)
    .set("Idempotency-Key", key)
    .send({ address, shippingMethod, email: guest.email, ...(couponCode ? { couponCode } : {}) })
    .timeout({ response: 14_000, deadline: 16_000 });
}

describe("checkout against PostgreSQL", () => {
  it("replays the exact 201 body after the cart is cleared", async () => {
    const variant = await seedVariant(3);
    const guest = await seedGuest(variant.id);
    const key = randomUUID();

    const first = await submit(guest, key).expect(201);
    const replay = await submit(guest, key).expect(201);

    expect(first.body).toMatchObject({
      orderNumber: /^SM-\d+$/,
      subtotalCents: 3200,
      shippingCents: 500,
      // US sales tax at the default 7.25% rate on a 3,200-cent subtotal.
      taxCents: 232,
      totalCents: 3932,
      status: "pending",
      paymentStatus: "paid",
    });
    expect(replay.body).toEqual(first.body);
    expect(await database().order.count({ where: { guestEmail: guest.email } })).toBe(1);
    expect(await database().cartItem.count({
      where: { variantId: variant.id, cart: { cartSession: { cartTokenHash: hashOpaqueToken(guest.token) } } },
    })).toBe(0);
  }, 20_000);

  it("rejects a different request submitted with the same key", async () => {
    const variant = await seedVariant(3);
    const guest = await seedGuest(variant.id);
    const key = randomUUID();

    await submit(guest, key).expect(201);
    await submit(guest, key, "express").expect(409).expect("Content-Type", /application\/problem\+json/);
    expect(await database().order.count({ where: { guestEmail: guest.email } })).toBe(1);
  }, 20_000);

  it("rejects an empty cart without persisting an order or the key claim", async () => {
    const guest = await seedGuest();
    const key = randomUUID();
    await submit(guest, key).expect(422).expect("Content-Type", /application\/problem\+json/);

    expect(await database().order.count({ where: { guestEmail: guest.email } })).toBe(0);
    expect(await database().idempotencyKey.findUnique({
      where: { scope_key: { scope: guestCartScope(hashOpaqueToken(guest.token)), key } },
    })).toBeNull();
  }, 20_000);

  it("reserves the last unit only once across concurrent checkouts", async () => {
    const variant = await seedVariant(1);
    const firstGuest = await seedGuest(variant.id);
    const secondGuest = await seedGuest(variant.id);

    const responses = await Promise.all([
      submit(firstGuest, randomUUID()),
      submit(secondGuest, randomUUID()),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(responses.find(({ status }) => status === 409)?.body).toMatchObject({
      shortSkus: [variant.sku],
    });

    expect(await database().order.count({
      where: { guestEmail: { in: [firstGuest.email, secondGuest.email] } },
    })).toBe(1);
    expect(await database().inventoryLevel.findMany({
      where: { variantId: variant.id },
      select: { onHand: true, reserved: true },
    })).toEqual([{ onHand: 1, reserved: 1 }]);
    expect(await database().inventoryMovement.count({
      where: { variantId: variant.id, type: MovementType.RESERVE },
    })).toBe(1);
  }, 20_000);

  it("applies a valid coupon and increments its redemption count", async () => {
    const variant = await seedVariant(3);
    const guest = await seedGuest(variant.id);
    const coupon = await database().coupon.create({
      data: { code: `CHECKOUT10${runId.slice(0, 8).toUpperCase()}`, percentOffBps: 1_000 },
    });

    // subtotal 3200; 10% off = 320; taxable 2880; tax 209; + shipping 500 = 3589.
    const response = await submit(guest, randomUUID(), "standard", coupon.code).expect(201);
    expect(response.body).toMatchObject({
      subtotalCents: 3200,
      discountCents: 320,
      taxCents: 209,
      totalCents: 3589,
    });

    const redeemed = await database().coupon.findUniqueOrThrow({
      where: { id: coupon.id },
      select: { timesRedeemed: true },
    });
    expect(redeemed.timesRedeemed).toBe(1);

    await database().coupon.delete({ where: { id: coupon.id } });
  }, 20_000);

  it("rejects an unknown coupon code", async () => {
    const variant = await seedVariant(3);
    const guest = await seedGuest(variant.id);

    await submit(guest, randomUUID(), "standard", "NOSUCHCODE")
      .expect(422)
      .expect("Content-Type", /application\/problem\+json/);
    expect(await database().order.count({ where: { guestEmail: guest.email } })).toBe(0);
  }, 20_000);
});