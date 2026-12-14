import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  MovementType,
  OrderStatus,
  PaymentStatus,
  PrismaClient,
  ProductStatus,
  Role,
} from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { SignJWT } from "jose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const jwtSecret = randomBytes(32).toString("hex");
const csrfToken = randomBytes(32).toString("base64url");
const backendDir = fileURLToPath(new URL("../../", import.meta.url));

async function startApi(databaseUrl: string, redisUrl: string) {
  const program = `
    const { app } = await import("./src/app.ts");
    const server = app.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") process.exit(1);
      console.log("yourMate_TEST_PORT=" + address.port);
    });
    server.once("error", (error) => {
      console.error(error);
      process.exit(1);
    });
  `;

  const child = spawn(process.env.BUN_EXECUTABLE ?? "bun", ["-e", program], {
    cwd: backendDir,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: "4000",
      DATABASE_URL: databaseUrl,
      REDIS_URL: redisUrl,
      JWT_SECRET: jwtSecret,
      REFRESH_SECRET: randomBytes(32).toString("hex"),
      CSRF_SECRET: randomBytes(32).toString("hex"),
      SEED_CUSTOMER_PASSWORD: randomBytes(16).toString("hex"),
      SEED_STAFF_PASSWORD: randomBytes(16).toString("hex"),
      SIMULATED_PAYMENT_MODE: "auto_paid",
      CORS_ORIGIN: "http://localhost:3000",
    },
  });

  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk: string) => {
    stderr = (stderr + chunk).slice(-4_000);
  });

  try {
    const port = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Bun API did not start within 12 seconds.\n${stderr}`));
      }, 12_000);

      child.once("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      child.once("exit", (code, signal) => {
        clearTimeout(timeout);
        reject(new Error(`Bun API exited (${code ?? signal}).\n${stderr}`));
      });
      child.stdout.on("data", (chunk: string) => {
        stdout = (stdout + chunk).slice(-4_000);
        const match = /yourMate_TEST_PORT=(\d+)/.exec(stdout);
        if (match?.[1]) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      });
    });

    return { child, http: request(`http://127.0.0.1:${port}`) };
  } catch (error) {
    child.kill();
    throw error;
  }
}

async function stopApi(api: Awaited<ReturnType<typeof startApi>>): Promise<void> {
  if (api.child.exitCode !== null || api.child.signalCode !== null) return;

  await new Promise<void>((resolve) => {
    const force = setTimeout(() => api.child.kill("SIGKILL"), 2_000);
    api.child.once("exit", () => {
      clearTimeout(force);
      resolve();
    });
    if (!api.child.kill("SIGTERM")) {
      clearTimeout(force);
      resolve();
    }
  });
}

async function authCookie(userId: string, role: Role): Promise<string> {
  const token = await new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("yourMate")
    .setAudience("yourMate-api")
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(new TextEncoder().encode(jwtSecret));

  return `access_token=${token}; csrf_token=${csrfToken}`;
}

async function createFixtures(db: PrismaClient) {
  const tag = randomUUID();

  return db.$transaction(async (tx) => {
    const makeUser = (label: string, role: Role) => tx.user.create({
      data: {
        email: `${label}-${tag}@example.test`,
        firstName: "Order",
        lastName: label,
        role,
        // These accounts never call login. Requests use signed test cookies.
        passwordHash: "not-a-password-hash",
      },
    });

    const owner = await makeUser("owner", Role.CUSTOMER);
    const stranger = await makeUser("stranger", Role.CUSTOMER);
    const staff = await makeUser("staff", Role.STAFF);

    const category = await tx.category.create({
      data: { name: "Order fixtures", slug: `order-category-${tag}` },
    });
    const brand = await tx.brand.create({
      data: { name: "Modular Goods", slug: `order-brand-${tag}` },
    });
    const warehouse = await tx.warehouse.create({
      data: { name: "Test fulfilment", code: `orders-${tag}` },
    });
    const product = await tx.product.create({
      data: {
        name: "Modular Desk Tray",
        slug: `desk-tray-${tag}`,
        description: "An office accessory used in order integration tests.",
        status: ProductStatus.ACTIVE,
        brandId: brand.id,
        categoryId: category.id,
      },
    });
    const variant = await tx.productVariant.create({
      data: {
        productId: product.id,
        sku: `TRAY-${tag}`,
        name: "Slate",
        priceCents: 2_400,
        isDefault: true,
      },
    });
    await tx.inventoryLevel.create({
      data: { variantId: variant.id, warehouseId: warehouse.id, onHand: 7, reserved: 3 },
    });

    const address = await tx.address.create({
      data: {
        userId: owner.id,
        fullName: "Order Owner",
        line1: "8 Oak Street",
        city: "Austin",
        state: "TX",
        postalCode: "78701",
        country: "US",
      },
    });

    async function makeOrder(status: "PENDING" | "CONFIRMED") {
      const [sequence] = await tx.$queryRaw<Array<{ number: string }>>`
        SELECT nextval('"yourMate_order_number_seq"')::text AS "number"
      `;
      if (!sequence) throw new Error("Order sequence returned no value");

      const order = await tx.order.create({
        data: {
          orderNumber: `SM-${sequence.number}`,
          userId: owner.id,
          status,
          shippingAddressId: address.id,
          subtotalCents: 2_400,
          shippingCents: 500,
          totalCents: 2_900,
          items: {
            create: {
              variantId: variant.id,
              productName: product.name,
              sku: variant.sku,
              quantity: 1,
              unitPriceCents: 2_400,
              totalCents: 2_400,
            },
          },
          statusHistories: { create: { toStatus: OrderStatus.PENDING } },
          paymentRecords: {
            create: { amountCents: 2_900, status: PaymentStatus.PAID },
          },
        },
      });

      if (status === OrderStatus.CONFIRMED) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: OrderStatus.PENDING,
            toStatus: OrderStatus.CONFIRMED,
            changedByUserId: staff.id,
            reason: "Fixture confirmation",
          },
        });
      }

      await tx.inventoryMovement.create({
        data: {
          variantId: variant.id,
          warehouseId: warehouse.id,
          quantity: 1,
          type: MovementType.RESERVE,
          referenceType: "order",
          referenceId: order.id,
        },
      });

      return order;
    }

    const pending = await makeOrder(OrderStatus.PENDING);
    const toProcess = await makeOrder(OrderStatus.CONFIRMED);
    const toCancel = await makeOrder(OrderStatus.CONFIRMED);

    return {
      owner, stranger, staff, category, brand, warehouse, product, variant,
      address, pending, toProcess, toCancel,
    };
  }, { timeout: 15_000 });
}

type Fixtures = Awaited<ReturnType<typeof createFixtures>>;

async function removeFixtures(db: PrismaClient, fixtures: Fixtures): Promise<void> {
  const { pending, toProcess, toCancel, variant, product, address } = fixtures;
  const orderIds = [pending.id, toProcess.id, toCancel.id];
  const userIds = [fixtures.owner.id, fixtures.stranger.id, fixtures.staff.id];

  await db.$transaction([
    db.auditLog.deleteMany({ where: { entityType: "order", entityId: { in: orderIds } } }),
    db.orderStatusLog.deleteMany({ where: { orderId: { in: orderIds } } }),
    db.inventoryMovement.deleteMany({ where: { variantId: variant.id } }),
    db.order.deleteMany({ where: { id: { in: orderIds } } }),
    db.address.delete({ where: { id: address.id } }),
    db.product.delete({ where: { id: product.id } }),
    db.warehouse.delete({ where: { id: fixtures.warehouse.id } }),
    db.brand.delete({ where: { id: fixtures.brand.id } }),
    db.category.delete({ where: { id: fixtures.category.id } }),
    db.user.deleteMany({ where: { id: { in: userIds } } }),
  ]);
}

describe("customer and staff orders against PostgreSQL", () => {
  let database: PrismaClient | undefined;
  let api: Awaited<ReturnType<typeof startApi>> | undefined;
  let fixtures: Fixtures | undefined;

  beforeAll(async () => {
    const dbUrl = process.env.TEST_DATABASE_URL;
    const redisUrl = process.env.TEST_REDIS_URL;
    if (!dbUrl || !redisUrl || !new URL(dbUrl).pathname.endsWith("_test")) {
      throw new Error("Set TEST_DATABASE_URL to a migrated database ending in _test and set TEST_REDIS_URL.");
    }

    database = new PrismaClient({
      adapter: new PrismaPg({ connectionString: dbUrl, max: 5 }),
    });
    fixtures = await createFixtures(database);
    api = await startApi(dbUrl, redisUrl);
  }, 35_000);

  afterAll(async () => {
    try {
      if (api) await stopApi(api);
      if (database && fixtures) await removeFixtures(database, fixtures);
    } finally {
      await database?.$disconnect();
    }
  }, 15_000);

  function context() {
    if (!database || !api || !fixtures) throw new Error("Order fixtures did not initialize");
    return { db: database, http: api.http, f: fixtures };
  }

  function inventory(db: PrismaClient, f: Fixtures) {
    return db.inventoryLevel.findUniqueOrThrow({
      where: {
        variantId_warehouseId: { variantId: f.variant.id, warehouseId: f.warehouse.id },
      },
      select: { onHand: true, reserved: true },
    });
  }

  it("lists only the customer's orders and returns 404 for another customer's detail or cancel", async () => {
    const { http, f } = context();
    const owner = await authCookie(f.owner.id, Role.CUSTOMER);
    const stranger = await authCookie(f.stranger.id, Role.CUSTOMER);
    const url = `/api/v1/account/orders/${f.pending.orderNumber}`;

    const page = await http.get("/api/v1/account/orders?pageSize=1").set("Cookie", owner).expect(200);
    expect(page.body).toMatchObject({ total: 3, page: 1, pageSize: 1 });
    expect(page.body.items).toHaveLength(1);
    const empty = await http.get("/api/v1/account/orders").set("Cookie", stranger).expect(200);
    expect(empty.body).toMatchObject({ total: 0, items: [] });

    const detail = await http.get(url).set("Cookie", owner).expect(200);
    expect(detail.body).toMatchObject({ orderNumber: f.pending.orderNumber, totalCents: 2_900 });
    await http.get(url).set("Cookie", stranger).expect("Content-Type", /application\/problem\+json/).expect(404);
    await http.post(`${url}/cancel`).set("Cookie", stranger)
      .set("X-CSRF-Token", csrfToken).expect(404);
  });

  it("enforces the admin and account roles and filters staff order results", async () => {
    const { http, f } = context();
    const customer = await authCookie(f.owner.id, Role.CUSTOMER);
    const staff = await authCookie(f.staff.id, Role.STAFF);

    await http.get("/api/v1/admin/staff/orders").expect(401);
    await http.get("/api/v1/admin/staff/orders").set("Cookie", customer).expect(403);
    await http.get("/api/v1/account/orders").set("Cookie", staff).expect(403);

    const list = await http.get("/api/v1/admin/staff/orders")
      .query({ status: "pending", q: f.owner.email.toUpperCase() })
      .set("Cookie", staff)
      .expect(200);
    expect(list.body).toMatchObject({
      total: 1,
      page: 1,
      pageSize: 20,
      items: [{ orderNumber: f.pending.orderNumber, status: "pending" }],
    });

    await http.get(`/api/v1/admin/staff/orders/${f.pending.orderNumber}`)
      .set("Cookie", staff).expect(200);
  });

  it("rejects missing CSRF and illegal transitions without changing inventory, history, or audit", async () => {
    const { db, http, f } = context();
    const staff = await authCookie(f.staff.id, Role.STAFF);
    const url = `/api/v1/admin/staff/orders/${f.pending.orderNumber}/transition`;
    const action = { to: "shipped", reason: "Integration check" };
    const before = await inventory(db, f);

    await http.post(url).set("Cookie", staff).send(action).expect(403);
    const rejected = await http.post(url).set("Cookie", staff)
      .set("X-CSRF-Token", csrfToken).send(action)
      .expect("Content-Type", /application\/problem\+json/).expect(409);
    expect(rejected.body).toMatchObject({
      currentStatus: "pending",
      allowedTransitions: ["confirmed", "cancelled"],
    });

    const order = await db.order.findUniqueOrThrow({
      where: { id: f.pending.id },
      include: { statusHistories: true },
    });
    expect(order.status).toBe(OrderStatus.PENDING);
    expect(order.statusHistories).toHaveLength(1);
    expect(await inventory(db, f)).toEqual(before);
    expect(await db.auditLog.count({ where: { entityId: order.id } })).toBe(0);
    expect(await db.inventoryMovement.count({ where: { referenceId: order.id } })).toBe(1);
  });

  it("commits the original reservation once when two processing requests race", async () => {
    const { db, http, f } = context();
    const staff = await authCookie(f.staff.id, Role.STAFF);
    const url = `/api/v1/admin/staff/orders/${f.toProcess.orderNumber}/transition`;
    const before = await inventory(db, f);
    const process = () => http.post(url).set("Cookie", staff)
      .set("X-CSRF-Token", csrfToken)
      .send({ to: "processing", reason: "Ready to pack" });

    const results = await Promise.all([process(), process()]);
    expect(results.map(({ status }) => status).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(results.find(({ status }) => status === 200)?.body.status).toBe("processing");

    expect(await inventory(db, f)).toEqual({
      onHand: before.onHand - 1,
      reserved: before.reserved - 1,
    });
    const commits = await db.inventoryMovement.findMany({
      where: { referenceId: f.toProcess.id, type: MovementType.COMMIT },
    });
    expect(commits).toMatchObject([{ warehouseId: f.warehouse.id, quantity: 1 }]);
    expect(await db.orderStatusHistory.count({
      where: { orderId: f.toProcess.id, toStatus: OrderStatus.PROCESSING },
    })).toBe(1);
    expect(await db.auditLog.count({ where: { entityId: f.toProcess.id } })).toBe(1);
  });

  it("releases the reservation on customer cancellation without decrementing on-hand stock", async () => {
    const { db, http, f } = context();
    const owner = await authCookie(f.owner.id, Role.CUSTOMER);
    const url = `/api/v1/account/orders/${f.toCancel.orderNumber}/cancel`;
    const before = await inventory(db, f);
    const cancel = () => http.post(url).set("Cookie", owner).set("X-CSRF-Token", csrfToken);

    const cancelled = await cancel().expect(200);
    expect(cancelled.body).toMatchObject({ status: "cancelled", paymentStatus: "paid" });
    await cancel().expect(409);
    expect(await inventory(db, f)).toEqual({
      onHand: before.onHand,
      reserved: before.reserved - 1,
    });
    const releases = await db.inventoryMovement.findMany({
      where: { referenceId: f.toCancel.id, type: MovementType.RELEASE },
    });
    expect(releases).toMatchObject([{ warehouseId: f.warehouse.id, quantity: 1 }]);
    expect(await db.orderStatusHistory.count({
      where: { orderId: f.toCancel.id, toStatus: OrderStatus.CANCELLED },
    })).toBe(1);
    expect(await db.auditLog.count({ where: { entityId: f.toCancel.id } })).toBe(1);
  });

  it("records an immutable staff-only status change log on transition", async () => {
    const { db, http, f } = context();
    const staff = await authCookie(f.staff.id, Role.STAFF);
    const owner = await authCookie(f.owner.id, Role.CUSTOMER);
    const url = `/api/v1/admin/staff/orders/${f.pending.orderNumber}/transition`;

    const transitioned = await http.post(url).set("Cookie", staff)
      .set("X-CSRF-Token", csrfToken)
      .send({ to: "confirmed", reason: "Call to confirm stock" })
      .expect(200);

    expect(transitioned.body).toMatchObject({ status: "confirmed" });
    expect(transitioned.body.statusLogs).toHaveLength(1);
    const log = transitioned.body.statusLogs[0];
    expect(log).toMatchObject({
      action: "Shipping edited",
      note: "Shipping Status: pending → confirmed",
      status: "confirmed",
      total: f.pending.totalCents,
      paymentStatus: "paid",
    });
    expect(log.user).toMatchObject({ id: f.staff.id });
    expect(log.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(log.time).toMatch(/^\d{2}:\d{2}$/);

    // The log row is persisted exactly as reported.
    const row = await db.orderStatusLog.findUniqueOrThrow({ where: { id: log.id } });
    expect(row).toMatchObject({
      orderId: f.pending.id,
      userId: f.staff.id,
      action: "Shipping edited",
      note: "Shipping Status: pending → confirmed",
      status: "confirmed",
      total: f.pending.totalCents,
      paymentStatus: "paid",
    });

    // Customers never see the status logs (staff-only audit surface).
    const customerView = await http.get(`/api/v1/account/orders/${f.pending.orderNumber}`)
      .set("Cookie", owner)
      .expect(200);
    expect(customerView.body.statusLogs).toEqual([]);

    // Logs are immutable: no update/delete route exists, and the row cannot be
    // modified through the order transition endpoint (only created).
    await http.post(url).set("Cookie", staff)
      .set("X-CSRF-Token", csrfToken)
      .send({ to: "shipped", reason: "No direct path from confirmed to shipped" })
      .expect(409);
    expect(await db.orderStatusLog.count({ where: { orderId: f.pending.id } })).toBe(1);
  });
});
