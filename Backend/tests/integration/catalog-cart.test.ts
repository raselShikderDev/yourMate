import { spawn, type ChildProcess } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, ProductStatus, Role } from "@prisma/client";
import { SignJWT } from "jose";
import request, { type Response } from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Vitest runs in Node; the API runs in a separate Bun process so password
 * hashing uses the real Bun.password implementation, not a mock.
 *
 * Requires a migrated database whose name ends in "_test", and Redis DB 15.
 * Only records created by this suite are removed. Redis is not flushed.
 */
const runId = randomUUID().replaceAll("-", "");
const prefix = `batch4-${runId}`;
const jwtSecret = randomBytes(48).toString("hex");
const password = randomBytes(24).toString("base64url");

const ids = {
  category: randomUUID(),
  brand: randomUUID(),
  warehouseA: randomUUID(),
  warehouseB: randomUUID(),
  mainProduct: randomUUID(),
  secondProduct: randomUUID(),
  draftProduct: randomUUID(),
  literalProduct: randomUUID(),
  mainVariant: randomUUID(),
  secondVariant: randomUUID(),
  draftVariant: randomUUID(),
  literalVariant: randomUUID(),
};

const createdUserIds = new Set<string>();
const guestSessionHashes = new Set<string>();
let database: PrismaClient | undefined;
let apiProcess: ChildProcess | undefined;
let baseUrl = "";
let processOutput = "";

type BrowserSession = {
  cookies: string[];
  csrf: string;
};

function db(): PrismaClient {
  if (!database) throw new Error("Test database is not initialized");
  return database;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function cookiesFrom(response: Response): string[] {
  const header: unknown = response.headers["set-cookie"];
  const values = typeof header === "string"
    ? [header]
    : Array.isArray(header)
      ? header.filter((value): value is string => typeof value === "string")
      : [];

  return values.map((value) => value.split(";")[0] ?? "");
}

function cookieValue(cookies: string[], name: string): string {
  const value = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  if (!value) throw new Error(`Response did not set ${name}`);
  return decodeURIComponent(value.slice(name.length + 1));
}

function sessionFrom(response: Response): BrowserSession {
  const cookies = cookiesFrom(response);
  return { cookies, csrf: cookieValue(cookies, "csrf_token") };
}

async function newGuest(): Promise<BrowserSession> {
  const response = await request(baseUrl).get("/api/v1/store/cart");
  expect(response.status).toBe(200);
  const session = sessionFrom(response);
  guestSessionHashes.add(hashToken(cookieValue(session.cookies, "cart_token")));
  return session;
}

async function newCustomer(label: string): Promise<{
  session: BrowserSession;
  email: string;
  id: string;
}> {
  const email = `${prefix}-${label}@example.test`;
  const response = await request(baseUrl)
    .post("/api/v1/auth/register")
    .send({
      email,
      password,
      firstName: "Morgan",
      lastName: "Rivera",
    });

  expect(response.status).toBe(201);
  const id = response.body.user.id as string;
  createdUserIds.add(id);

  return { session: sessionFrom(response), email, id };
}

function add(
  session: BrowserSession,
  variantId: string,
  quantity: number,
) {
  return request(baseUrl)
    .post("/api/v1/store/cart/items")
    .set("Cookie", session.cookies)
    .set("X-CSRF-Token", session.csrf)
    .send({ variantId, quantity });
}

async function unusedPort(): Promise<number> {
  return new Promise<number>((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not allocate a test port"));
        return;
      }

      server.close((error) => {
        if (error) reject(error);
        else resolvePort(address.port);
      });
    });
  });
}

async function waitForApi(): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (apiProcess?.exitCode !== null && apiProcess?.exitCode !== undefined) {
      throw new Error(`Bun API exited before readiness:\n${processOutput}`);
    }

    try {
      const response = await request(baseUrl)
        .get("/api/v1/readyz")
        .timeout({ response: 500, deadline: 1_000 });

      if (response.status === 200) return;
    } catch {
      // The listener or dependencies may still be starting.
    }

    await new Promise<void>((done) => setTimeout(done, 100));
  }

  throw new Error(`Bun API did not become ready:\n${processOutput}`);
}

async function stopApi(): Promise<void> {
  const child = apiProcess;
  if (!child || child.exitCode !== null || child.signalCode !== null) return;

  await new Promise<void>((done) => {
    const forceKill = setTimeout(() => child.kill("SIGKILL"), 12_000);
    child.once("exit", () => {
      clearTimeout(forceKill);
      done();
    });
    child.kill("SIGTERM");
  });
}

beforeAll(async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  const redisUrl = process.env.TEST_REDIS_URL;

  if (!databaseUrl || !redisUrl) {
    throw new Error("Set TEST_DATABASE_URL and TEST_REDIS_URL before running this suite");
  }

  const parsedDatabaseUrl = new URL(databaseUrl);
  if (!decodeURIComponent(parsedDatabaseUrl.pathname.slice(1)).endsWith("_test")) {
    throw new Error("Refusing to test against a database not ending in _test");
  }

  if (new URL(redisUrl).pathname !== "/15") {
    throw new Error("TEST_REDIS_URL must use the isolated Redis database /15");
  }

  database = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl, max: 5 }),
  });
  await database.$connect();

  await database.$transaction(async (tx) => {
    await tx.category.create({
      data: {
        id: ids.category,
        slug: `${prefix}-essentials`,
        name: `${prefix} Essentials`,
      },
    });
    await tx.brand.create({
      data: {
        id: ids.brand,
        slug: `${prefix}-fieldwork`,
        name: "Fieldwork",
      },
    });
    await tx.warehouse.createMany({
      data: [
        { id: ids.warehouseA, code: `${prefix}-east`, name: "East Test Warehouse" },
        { id: ids.warehouseB, code: `${prefix}-west`, name: "West Test Warehouse" },
      ],
    });

    const products = [
      {
        id: ids.mainProduct,
        variantId: ids.mainVariant,
        slug: `${prefix}-a-pack`,
        name: "A Trail Pack",
        description: `${prefix} A durable commuter pack with padded storage.`,
        status: ProductStatus.ACTIVE,
        priceCents: 12_900,
      },
      {
        id: ids.secondProduct,
        variantId: ids.secondVariant,
        slug: `${prefix}-b-flask`,
        name: "B Trail Flask",
        description: `${prefix} An insulated steel flask.`,
        status: ProductStatus.ACTIVE,
        priceCents: 2_500,
      },
      {
        id: ids.literalProduct,
        variantId: ids.literalVariant,
        slug: `${prefix}-c-kit`,
        name: "C Repair Kit",
        description: `${prefix} Literal search marker 100%_ready.`,
        status: ProductStatus.ACTIVE,
        priceCents: 1_200,
      },
      {
        id: ids.draftProduct,
        variantId: ids.draftVariant,
        slug: `${prefix}-draft`,
        name: "Unreleased Trail Pack",
        description: `${prefix} Not publicly available.`,
        status: ProductStatus.DRAFT,
        priceCents: 15_900,
      },
    ];

    for (const product of products) {
      await tx.product.create({
        data: {
          id: product.id,
          slug: product.slug,
          name: product.name,
          description: product.description,
          status: product.status,
          categoryId: ids.category,
          brandId: ids.brand,
          variants: {
            create: {
              id: product.variantId,
              sku: `${prefix}-${product.variantId}`,
              name: "Original",
              priceCents: product.priceCents,
              isDefault: true,
              inventoryLevels: {
                create: [
                  { warehouseId: ids.warehouseA, onHand: 12, reserved: 2 },
                  { warehouseId: ids.warehouseB, onHand: 8, reserved: 3 },
                ],
              },
            },
          },
        },
      });
    }
  });

  const port = await unusedPort();
  baseUrl = `http://127.0.0.1:${port}`;

  apiProcess = spawn(process.env.BUN_EXECUTABLE ?? "bun", ["src/server.ts"], {
    cwd: resolve(process.cwd()),
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      DATABASE_URL: databaseUrl,
      REDIS_URL: redisUrl,
      JWT_SECRET: jwtSecret,
      REFRESH_SECRET: randomBytes(48).toString("hex"),
      CSRF_SECRET: randomBytes(48).toString("hex"),
      SEED_CUSTOMER_PASSWORD: password,
      SEED_STAFF_PASSWORD: randomBytes(24).toString("base64url"),
      SIMULATED_PAYMENT_MODE: "auto_paid",
      CORS_ORIGIN: "http://localhost:3000",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const capture = (chunk: Buffer): void => {
    processOutput = (processOutput + chunk.toString()).slice(-12_000);
  };

  apiProcess.stdout?.on("data", capture);
  apiProcess.stderr?.on("data", capture);
  apiProcess.on("error", (error) => {
    processOutput += `\n${error.message}`;
  });

  await waitForApi();
}, 60_000);

afterAll(async () => {
  await stopApi();

  if (database) {
    try {
      await database.$transaction(async (tx) => {
        await tx.cartSession.deleteMany({
          where: { cartTokenHash: { in: [...guestSessionHashes] } },
        });
        await tx.user.deleteMany({
          where: { id: { in: [...createdUserIds] } },
        });
        await tx.product.deleteMany({
          where: {
            id: {
              in: [
                ids.mainProduct,
                ids.secondProduct,
                ids.literalProduct,
                ids.draftProduct,
              ],
            },
          },
        });
        await tx.warehouse.deleteMany({
          where: { id: { in: [ids.warehouseA, ids.warehouseB] } },
        });
        await tx.category.deleteMany({ where: { id: ids.category } });
        await tx.brand.deleteMany({ where: { id: ids.brand } });
      });
    } finally {
      await database.$disconnect();
    }
  }
}, 30_000);

describe("public catalog", () => {
  it("returns categories and paginates active products with a total", async () => {
    const categories = await request(baseUrl).get("/api/v1/store/categories");
    expect(categories.status).toBe(200);
    expect(categories.body.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: ids.category, slug: `${prefix}-essentials` }),
    ]));

    const response = await request(baseUrl)
      .get("/api/v1/store/products")
      .query({ category: `${prefix}-essentials`, page: 2, pageSize: 1 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ total: 3, page: 2, pageSize: 1 });
    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].id).toBe(ids.secondProduct);
  });

  it("searches descriptions case-insensitively and treats wildcard input literally", async () => {
    const response = await request(baseUrl)
      .get("/api/v1/store/products")
      .query({ category: `${prefix}-essentials`, q: "PADDED STORAGE" });

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.items[0].id).toBe(ids.mainProduct);

    const literal = await request(baseUrl)
      .get("/api/v1/store/products")
      .query({ category: `${prefix}-essentials`, q: "100%_ready" });

    expect(literal.status).toBe(200);
    expect(literal.body.total).toBe(1);
    expect(literal.body.items[0].id).toBe(ids.literalProduct);
  });

  it("sums available inventory across warehouses and hides drafts", async () => {
    const response = await request(baseUrl)
      .get(`/api/v1/store/products/${prefix}-a-pack`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id: ids.mainProduct,
      currency: "USD",
      priceFromCents: 12_900,
      available: 15,
    });
    expect(response.body.variants[0]).toMatchObject({
      id: ids.mainVariant,
      priceCents: 12_900,
      available: 15,
    });

    await request(baseUrl)
      .get(`/api/v1/store/products/${prefix}-draft`)
      .expect(404);
  });

  it("rejects oversized pages and returns an empty page for no matches", async () => {
    await request(baseUrl)
      .get("/api/v1/store/products")
      .query({ pageSize: 51 })
      .expect(422);

    const response = await request(baseUrl)
      .get("/api/v1/store/products")
      .query({ category: `${prefix}-essentials`, q: "no-such-trail-equipment" });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ items: [], total: 0 });
  });
});

describe("guest and customer carts", () => {
  it("bootstraps secure cookie attributes and stores only a hash of the guest token", async () => {
    const response = await request(baseUrl).get("/api/v1/store/cart");
    expect(response.status).toBe(200);

    const session = sessionFrom(response);
    const token = cookieValue(session.cookies, "cart_token");
    const tokenHash = hashToken(token);
    guestSessionHashes.add(tokenHash);

    const headers = response.headers["set-cookie"] as unknown as string[];
    expect(headers.find((header) => header.startsWith("cart_token=")))
      .toMatch(/HttpOnly/);
    expect(headers.find((header) => header.startsWith("cart_token=")))
      .toMatch(/SameSite=Lax/);
    expect(headers.find((header) => header.startsWith("csrf_token=")))
      .not.toMatch(/HttpOnly/);

    const stored = await db().cartSession.findUnique({
      where: { cartTokenHash: tokenHash },
      include: { cart: true },
    });

    expect(stored?.cart?.id).toBe(response.body.id);
    expect(stored?.cartTokenHash).not.toBe(token);
    expect(JSON.stringify(response.body)).not.toContain(token);
    expect(response.body).toMatchObject({ items: [], subtotalCents: 0, itemCount: 0 });
  });

  it("requires CSRF and calculates line totals from database prices", async () => {
    const guest = await newGuest();

    await request(baseUrl)
      .post("/api/v1/store/cart/items")
      .set("Cookie", guest.cookies)
      .send({ variantId: ids.mainVariant, quantity: 2 })
      .expect(403);

    await request(baseUrl)
      .post("/api/v1/store/cart/items")
      .set("Cookie", guest.cookies)
      .set("X-CSRF-Token", guest.csrf)
      .send({ variantId: ids.mainVariant, quantity: 2, priceCents: 1 })
      .expect(422);

    const response = await add(guest, ids.mainVariant, 2);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ itemCount: 2, subtotalCents: 25_800 });
    expect(response.body.items[0]).toMatchObject({
      variantId: ids.mainVariant,
      quantity: 2,
      unitPriceCents: 12_900,
      lineTotalCents: 25_800,
      available: 15,
      isAvailable: true,
    });

    await request(baseUrl)
      .patch(`/api/v1/store/cart/items/${ids.mainVariant}`)
      .set("Cookie", guest.cookies)
      .set("X-CSRF-Token", guest.csrf)
      .send({ quantity: 3 })
      .expect(200);

    const removed = await request(baseUrl)
      .delete(`/api/v1/store/cart/items/${ids.mainVariant}`)
      .set("Cookie", guest.cookies)
      .set("X-CSRF-Token", guest.csrf);

    expect(removed.status).toBe(200);
    expect(removed.body).toMatchObject({ items: [], subtotalCents: 0 });
  });

  it("enforces quantity limits and rejects draft variants", async () => {
    const guest = await newGuest();
    await add(guest, ids.mainVariant, 10).expect(200);
    await add(guest, ids.mainVariant, 1).expect(422);
    await add(guest, ids.secondVariant, 0).expect(422);
    await add(guest, ids.draftVariant, 1).expect(404);

    const response = await request(baseUrl)
      .get("/api/v1/store/cart")
      .set("Cookie", guest.cookies);

    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].quantity).toBe(10);
  });

  it("serializes concurrent additions without duplicating a cart line", async () => {
    const guest = await newGuest();

    const responses = await Promise.all([
      add(guest, ids.secondVariant, 2),
      add(guest, ids.secondVariant, 3),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);

    const response = await request(baseUrl)
      .get("/api/v1/store/cart")
      .set("Cookie", guest.cookies);

    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].quantity).toBe(5);

    const count = await db().cartItem.count({
      where: { cartId: response.body.id, variantId: ids.secondVariant },
    });
    expect(count).toBe(1);
  });

  it("does not expose one guest's cart to another guest", async () => {
    const first = await newGuest();
    const second = await newGuest();
    await add(first, ids.mainVariant, 1).expect(200);

    const response = await request(baseUrl)
      .get("/api/v1/store/cart")
      .set("Cookie", second.cookies);

    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([]);
  });

  it("replaces expired guest sessions instead of reopening their carts", async () => {
    const guest = await newGuest();
    await add(guest, ids.mainVariant, 1).expect(200);

    const oldHash = hashToken(cookieValue(guest.cookies, "cart_token"));
    await db().cartSession.update({
      where: { cartTokenHash: oldHash },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    const response = await request(baseUrl)
      .get("/api/v1/store/cart")
      .set("Cookie", guest.cookies);

    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([]);

    const newToken = cookieValue(cookiesFrom(response), "cart_token");
    guestSessionHashes.add(hashToken(newToken));
    expect(hashToken(newToken)).not.toBe(oldHash);
    expect(await db().cartSession.findUnique({
      where: { cartTokenHash: oldHash },
    })).toBeNull();
  });

  it("merges on login, caps quantities, deletes the guest cart, and prevents replay", async () => {
    const customer = await newCustomer("merge");
    await add(customer.session, ids.mainVariant, 7).expect(200);

    const guest = await newGuest();
    const guestCart = await add(guest, ids.mainVariant, 6);
    expect(guestCart.status).toBe(200);
    await add(guest, ids.secondVariant, 2).expect(200);

    const response = await request(baseUrl)
      .post("/api/v1/auth/login")
      .set("Cookie", guest.cookies)
      .send({ email: customer.email, password, portal: "customer" });

    expect(response.status).toBe(200);
    const signedIn = sessionFrom(response);

    const cart = await request(baseUrl)
      .get("/api/v1/store/cart")
      .set("Cookie", signedIn.cookies);

    expect(cart.status).toBe(200);
    expect(cart.body.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ variantId: ids.mainVariant, quantity: 10 }),
      expect.objectContaining({ variantId: ids.secondVariant, quantity: 2 }),
    ]));
    expect(cart.body.subtotalCents).toBe(134_000);

    expect(await db().cart.findUnique({
      where: { id: guestCart.body.id },
    })).toBeNull();

    const oldHash = hashToken(cookieValue(guest.cookies, "cart_token"));
    expect(await db().cartSession.findUnique({
      where: { cartTokenHash: oldHash },
    })).toBeNull();

    // Replaying the same cart cookie cannot apply its lines a second time.
    await request(baseUrl)
      .post("/api/v1/auth/login")
      .set("Cookie", guest.cookies)
      .send({ email: customer.email, password, portal: "customer" })
      .expect(200);

    const unchanged = await request(baseUrl)
      .get("/api/v1/store/cart")
      .set("Cookie", signedIn.cookies);

    expect(unchanged.body.items).toEqual(cart.body.items);
  }, 20_000);

  it("separates customer carts and rejects staff or invalid access cookies", async () => {
    const customerA = await newCustomer("owner-a");
    const customerB = await newCustomer("owner-b");

    await add(customerA.session, ids.secondVariant, 1).expect(200);

    const otherCart = await request(baseUrl)
      .get("/api/v1/store/cart")
      .set("Cookie", customerB.session.cookies);

    expect(otherCart.status).toBe(200);
    expect(otherCart.body.items).toEqual([]);

    const staffToken = await new SignJWT({ role: Role.STAFF })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer("yourMate")
      .setAudience("yourMate-api")
      .setSubject(randomUUID())
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(new TextEncoder().encode(jwtSecret));

    await request(baseUrl)
      .get("/api/v1/store/cart")
      .set("Cookie", [`access_token=${staffToken}`])
      .expect(403);

    await request(baseUrl)
      .get("/api/v1/store/cart")
      .set("Cookie", ["access_token=invalid"])
      .expect(401);
  }, 20_000);
});