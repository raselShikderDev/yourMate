import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type AddressInfo } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { Redis } from "ioredis";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "../../src/lib/password.js";

const auth = "/api/v1/auth";
const emails: string[] = [];
let api: ReturnType<typeof request>;
let db: PrismaClient | undefined;
let cache: Redis | undefined;
let server: ChildProcess | undefined;
let serverOutput = "";

function credentials() {
  const email = `auth-${randomUUID()}@yourMate.test`;
  emails.push(email.toLowerCase());
  return {
    email,
    firstName: "River",
    lastName: "Chen",
    password: randomBytes(24).toString("base64url"),
  };
}

const customerLogin = (input: ReturnType<typeof credentials>) =>
  ({ email: input.email, password: input.password, portal: "customer" as const });

function cookieHeader(headers: unknown): string[] {
  if (typeof headers === "string") return [headers];
  if (Array.isArray(headers) && headers.every((entry) => typeof entry === "string")) {
    return headers as string[];
  }
  throw new Error("Expected Set-Cookie headers");
}

function sessionCookies(headers: unknown) {
  const entries = cookieHeader(headers);
  function get(name: string): string {
    const entry = entries.find((line) => line.startsWith(`${name}=`));
    if (!entry) throw new Error(`Missing ${name} cookie`);
    return entry.slice(name.length + 1).split(";")[0] ?? "";
  }
  const access = get("access_token");
  const refresh = get("refresh_token");
  const csrf = get("csrf_token");
  return {
    access,
    refresh,
    csrf,
    header: `access_token=${access}; refresh_token=${refresh}; csrf_token=${csrf}`,
  };
}

function refreshWith(session: ReturnType<typeof sessionCookies>) {
  return api.post(`${auth}/refresh`)
    .set("Cookie", session.header)
    .set("X-CSRF-Token", session.csrf);
}

async function localPort(): Promise<number> {
  const probe = createServer();
  const listening = once(probe, "listening");
  probe.listen(0, "127.0.0.1");
  await listening;
  const port = (probe.address() as AddressInfo).port;
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => error ? reject(error) : resolve());
  });
  return port;
}

async function clearLoginCounters(): Promise<void> {
  if (!cache) return;
  // DB 15 on the local Compose service is reserved for integration tests.
  // Only delete this middleware's keys; never FLUSHDB.
  let cursor = "0";
  do {
    const [next, keys] = await cache.scan(cursor, "MATCH", "yourMate:login:*", "COUNT", 100);
    cursor = next;
    if (keys.length > 0) await cache.del(...keys);
  } while (cursor !== "0");
}

function loopbackEndpoint(raw: string, databasePath: string): URL {
  const url = new URL(raw);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.pathname !== databasePath) {
    throw new Error(`Use a local test service with path ${databasePath}; refusing ${url.hostname}${url.pathname}`);
  }
  return url;
}

beforeAll(async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  const redisUrl = process.env.TEST_REDIS_URL;
  if (!databaseUrl || !redisUrl) {
    throw new Error("Set TEST_DATABASE_URL and TEST_REDIS_URL using the Batch 3 checks");
  }
  loopbackEndpoint(databaseUrl, "/yourMate_test");
  loopbackEndpoint(redisUrl, "/15");

  db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl, max: 5 }),
  });
  await db.$connect();
  cache = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 });
  await cache.connect();
  await clearLoginCounters();

  const port = await localPort();
  const base = `http://127.0.0.1:${port}`;
  api = request(base);

  // Vitest can run in Node. The real API must run in Bun for Bun.password.
  server = spawn("bun", ["src/server.ts"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      DATABASE_URL: databaseUrl,
      REDIS_URL: redisUrl,
      JWT_SECRET: randomBytes(48).toString("base64url"),
      REFRESH_SECRET: randomBytes(48).toString("base64url"),
      CSRF_SECRET: randomBytes(48).toString("base64url"),
      SEED_CUSTOMER_PASSWORD: randomBytes(24).toString("base64url"),
      SEED_STAFF_PASSWORD: randomBytes(24).toString("base64url"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const capture = (chunk: Buffer) => {
    serverOutput = (serverOutput + chunk.toString()).slice(-4000);
  };
  server.stdout?.on("data", capture);
  server.stderr?.on("data", capture);
  let startError: Error | undefined;
  server.once("error", (err) => { startError = err; });

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (startError) throw startError;
    if (server.exitCode !== null || server.signalCode !== null) {
      throw new Error(`Bun API exited during startup:\n${serverOutput}`);
    }
    try {
      const readiness = await api.get("/api/v1/readyz").timeout(1000);
      if (readiness.status === 200) return;
    } catch {
      // A connection refusal is expected before app.listen completes.
    }
    await delay(100);
  }
  throw new Error(`Bun API did not become ready:\n${serverOutput}`);
}, 25_000);

afterAll(async () => {
  try {
    if (server?.pid && server.exitCode === null && server.signalCode === null) {
      const child = server;
      const exited = once(child, "exit");
      const timer = setTimeout(() => child.kill("SIGKILL"), 5000);
      try {
        child.kill("SIGTERM");
        await exited;
      } finally {
        clearTimeout(timer);
      }
    }
    if (db && emails.length > 0) {
      const users = await db.user.findMany({
        where: { email: { in: emails } },
        select: { id: true },
      });
      const ids = users.map((user) => user.id);
      await db.$transaction([
        db.refreshSession.deleteMany({ where: { userId: { in: ids } } }),
        db.user.deleteMany({ where: { id: { in: ids } } }),
      ]);
    }
  } finally {
    cache?.disconnect();
    await db?.$disconnect();
  }
}, 15_000);

describe.sequential("yourMate cookie authentication", () => {
  it("registers a customer, sets scoped cookies, and returns only the public profile", async () => {
    const input = credentials();
    const response = await api.post(`${auth}/register`).send(input).expect(201);
    const lines = cookieHeader(response.headers["set-cookie"]);
    const session = sessionCookies(lines);

    expect(response.body.user).toEqual({
      id: expect.any(String),
      email: input.email.toLowerCase(),
      firstName: input.firstName,
      lastName: input.lastName,
      role: "CUSTOMER",
      mfaEnabled: false,
    });
    expect(response.body).toEqual({ user: response.body.user });
    const access = lines.find((line) => line.startsWith("access_token="));
    const refresh = lines.find((line) => line.startsWith("refresh_token="));
    const csrf = lines.find((line) => line.startsWith("csrf_token="));
    expect(access).toMatch(/;\s*HttpOnly/i);
    expect(access).toMatch(/;\s*Path=\/;/i);
    expect(access).toMatch(/;\s*Max-Age=900;/i);
    expect(refresh).toMatch(/;\s*HttpOnly/i);
    expect(refresh).toMatch(/;\s*Path=\/api\/v1\/auth;/i);
    expect(refresh).toMatch(/;\s*Max-Age=2592000;/i);
    expect(csrf).not.toMatch(/;\s*HttpOnly/i);
    for (const line of lines) expect(line).toMatch(/;\s*SameSite=Lax/i);

    const me = await api.get(`${auth}/me`)
      .set("Cookie", `access_token=${session.access}`)
      .expect(200);
    expect(me.body).toEqual(response.body);
  });

  it("rejects a short password without creating an account", async () => {
    const input = credentials();
    await api.post(`${auth}/register`)
      .send({ ...input, password: "short" })
      .expect("Content-Type", /application\/problem\+json/)
      .expect(422);
    expect(await db!.user.count({ where: { email: input.email.toLowerCase() } })).toBe(0);
  });

  it("rejects bad credentials and accepts a valid login", async () => {
    await clearLoginCounters();
    const input = credentials();
    await api.post(`${auth}/register`).send(input).expect(201);
    await api.post(`${auth}/login`)
      .send({ email: input.email, password: `${input.password}x`, portal: "customer" })
      .expect(401);
    const loggedIn = await api.post(`${auth}/login`)
      .send(customerLogin(input))
      .expect(200);
    expect(loggedIn.body.user.email).toBe(input.email.toLowerCase());
    expect(sessionCookies(loggedIn.headers["set-cookie"]).refresh).toMatch(/^[\w-]{43}$/);
  });

  it("rejects a customer using the admin page and a staff account using the customer page", async () => {
    await clearLoginCounters();
    const customer = credentials();
    await api.post(`${auth}/register`).send(customer).expect(201);

    // A customer submitting on the staff (admin) page is redirected with an error.
    const staffPage = await api.post(`${auth}/login`)
      .send({ email: customer.email, password: customer.password, portal: "staff" })
      .expect(401);
    expect(staffPage.body.detail).toMatch(/customer login page/i);

    // Promote the account to staff, then confirm the customer page rejects it.
    const staffEmail = `staff-${randomUUID()}@yourMate.test`;
    emails.push(staffEmail.toLowerCase());
    const staffPassword = randomBytes(24).toString("base64url");
    const staffUser = await db!.user.create({
      data: {
        email: staffEmail.toLowerCase(),
        passwordHash: await hashPassword(staffPassword, { algorithm: "argon2id" }),
        firstName: "Rae",
        lastName: "Ito",
        role: "STAFF",
      },
    });
    void staffUser;

    const customerPage = await api.post(`${auth}/login`)
      .send({ email: staffEmail, password: staffPassword, portal: "customer" })
      .expect(401);
    expect(customerPage.body.detail).toMatch(/admin login page/i);

    // The staff account succeeds on the staff page.
    await api.post(`${auth}/login`)
      .send({ email: staffEmail, password: staffPassword, portal: "staff" })
      .expect(200);
  });

  it("rotates a refresh token and revokes its successor if the old token is replayed", async () => {
    const response = await api.post(`${auth}/register`).send(credentials()).expect(201);
    const original = sessionCookies(response.headers["set-cookie"]);
    const rotated = await refreshWith(original).expect(200);
    const successor = sessionCookies(rotated.headers["set-cookie"]);
    expect(successor.refresh).not.toBe(original.refresh);

    await refreshWith(original).expect(401);
    await refreshWith(successor).expect(401);
  });

  it("rejects missing and mismatched CSRF headers before consuming a refresh token", async () => {
    const response = await api.post(`${auth}/register`).send(credentials()).expect(201);
    const session = sessionCookies(response.headers["set-cookie"]);
    await api.post(`${auth}/refresh`).set("Cookie", session.header).expect(403);
    await api.post(`${auth}/refresh`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", "incorrect")
      .expect(403);
    await refreshWith(session).expect(200);
  });

  it("requires authentication for admin routes and rejects a customer before route dispatch", async () => {
    await api.get("/api/v1/admin/staff/orders").expect(401);
    const response = await api.post(`${auth}/register`).send(credentials()).expect(201);
    const session = sessionCookies(response.headers["set-cookie"]);
    await api.get("/api/v1/admin/staff/orders")
      .set("Cookie", `access_token=${session.access}`)
      .expect("Content-Type", /application\/problem\+json/)
      .expect(403);
  });

  it("logs out only with CSRF proof and invalidates the refresh family", async () => {
    const response = await api.post(`${auth}/register`).send(credentials()).expect(201);
    const session = sessionCookies(response.headers["set-cookie"]);
    await api.post(`${auth}/logout`).set("Cookie", session.header).expect(403);
    const loggedOut = await api.post(`${auth}/logout`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .expect(204);
    const expired = cookieHeader(loggedOut.headers["set-cookie"]);
    for (const name of ["access_token", "refresh_token", "csrf_token"]) {
      expect(expired.find((line) => line.startsWith(`${name}=;`))).toMatch(/Expires=/i);
    }
    await refreshWith(session).expect(401);
  });
});

describe.sequential("demo login", () => {
  // The demo accounts are seeded in the real database by email. The disposable
  // test database is not seeded, so create them here with the same emails.
  async function ensureDemoUser(role: "CUSTOMER" | "STAFF") {
    const email = role === "CUSTOMER" ? "customer@yourMate.test" : "staff@yourMate.test";
    emails.push(email);
    const existing = await db!.user.findUnique({ where: { email } });
    if (existing) return existing;
    return db!.user.create({
      data: {
        email,
        passwordHash: await hashPassword(randomBytes(24).toString("base64url"), {
          algorithm: "argon2id",
        }),
        firstName: "Demo",
        lastName: role === "CUSTOMER" ? "Customer" : "Staff",
        role,
      },
    });
  }

  it("signs in as the demo customer and sets an access_token cookie", async () => {
    await clearLoginCounters();
    await ensureDemoUser("CUSTOMER");
    const response = await api.post(`${auth}/demo`)
      .send({ role: "CUSTOMER" })
      .expect(200);
    expect(response.body.user.role).toBe("CUSTOMER");
    const lines = cookieHeader(response.headers["set-cookie"]);
    expect(lines.find((line) => line.startsWith("access_token="))).toBeDefined();
  });

  it("signs in as the demo staff", async () => {
    await clearLoginCounters();
    await ensureDemoUser("STAFF");
    const response = await api.post(`${auth}/demo`)
      .send({ role: "STAFF" })
      .expect(200);
    expect(response.body.user.role).toBe("STAFF");
  });

  it("rejects an unsupported role at the schema boundary", async () => {
    // ADMIN and SUPER_ADMIN are valid demo roles since 14acfbc; use a role the
    // schema genuinely does not accept.
    await api.post(`${auth}/demo`)
      .send({ role: "OWNER" })
      .expect("Content-Type", /application\/problem\+json/)
      .expect(422);
  });

  it("self-heals a demo account whose role drifted from the requested tier", async () => {
    await clearLoginCounters();
    // Seed the demo STAFF account, then re-role it to ADMIN to simulate drift.
    const staff = await ensureDemoUser("STAFF");
    await db!.user.update({ where: { id: staff.id }, data: { role: "ADMIN" } });
    const response = await api.post(`${auth}/demo`)
      .send({ role: "STAFF" })
      .expect(200);
    // The session is issued for the requested tier, not the drifted one.
    expect(response.body.user.role).toBe("STAFF");
    // The row is healed back so future demo logins are consistent.
    const healed = await db!.user.findUniqueOrThrow({ where: { id: staff.id } });
    expect(healed.role).toBe("STAFF");
  });
});

describe.sequential("suspended users are read-only", () => {
  it("lets a suspended user sign in but blocks their writes", async () => {
    await clearLoginCounters();

    // A staff account that will be suspended, plus a customer who owns a ticket.
    const staffEmail = `suspend-staff-${randomUUID()}@yourMate.test`;
    const staffPassword = randomBytes(24).toString("base64url");
    emails.push(staffEmail.toLowerCase());
    const staff = await db!.user.create({
      data: {
        email: staffEmail.toLowerCase(),
        passwordHash: await hashPassword(staffPassword, { algorithm: "argon2id" }),
        firstName: "Suspend",
        lastName: "Staff",
        role: "STAFF",
        suspended: true,
      },
    });

    const customerEmail = `suspend-cust-${randomUUID()}@yourMate.test`;
    emails.push(customerEmail.toLowerCase());
    const customer = await db!.user.create({
      data: {
        email: customerEmail.toLowerCase(),
        passwordHash: await hashPassword(randomBytes(24).toString("base64url"), {
          algorithm: "argon2id",
        }),
        firstName: "Suspend",
        lastName: "Customer",
        role: "CUSTOMER",
      },
    });

    const ticket = await db!.supportTicket.create({
      data: {
        userId: customer.id,
        subject: "Write-guard check",
        status: "OPEN",
        messages: {
          create: {
            authorId: customer.id,
            authorRole: "CUSTOMER",
            body: "Is anyone there?",
          },
        },
      },
    });

    // Suspended staff still signs in and receives a session (decision 1).
    const login = await api.post(`${auth}/login`)
      .send({ email: staffEmail, password: staffPassword, portal: "staff" })
      .expect(200);
    const session = sessionCookies(login.headers["set-cookie"]);
    // A JWT is three base64url segments joined by dots: header.payload.signature.
    expect(session.access).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);

    // Reads are allowed.
    await api.get("/api/v1/admin/staff/tickets")
      .set("Cookie", `access_token=${session.access}`)
      .expect(200);

    // A write is rejected by the write-guard with 403.
    await api.post(`/api/v1/admin/staff/tickets/${ticket.id}/reply`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .send({ body: "Should be blocked" })
      .expect("Content-Type", /application\/problem\+json/)
      .expect(403);

    // A suspended STAFF cannot transition a ticket (write-guard on /admin/staff).
    await api.post(`/api/v1/admin/staff/tickets/${ticket.id}/transition`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .send({ to: "in_progress", reason: "Blocked transition" })
      .expect("Content-Type", /application\/problem\+json/)
      .expect(403);

    // The session is NOT revoked on suspension (decision 1): the refresh token
    // still works even after the account was suspended.
    await refreshWith(session).expect(200);
  }, 25_000);
});

describe.sequential("customer account profile and address", () => {
  const account = "/api/v1/account";

  const addressBody = (overrides: Record<string, unknown> = {}) => ({
    fullName: "River Chen",
    line1: "1 Market Street",
    city: "San Francisco",
    state: "CA",
    postalCode: "94105",
    country: "US",
    ...overrides,
  });

  it("updates the profile and persists the new names", async () => {
    const input = credentials();
    const register = await api.post(`${auth}/register`).send(input).expect(201);
    const session = sessionCookies(register.headers["set-cookie"]);

    const patched = await api.patch(`${account}/profile`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .send({ firstName: "Avery", lastName: "Stone" })
      .expect(200);
    expect(patched.body.user).toEqual({
      id: expect.any(String),
      email: input.email.toLowerCase(),
      firstName: "Avery",
      lastName: "Stone",
      role: "CUSTOMER",
      mfaEnabled: false,
    });

    const stored = await db!.user.findUniqueOrThrow({
      where: { email: input.email.toLowerCase() },
    });
    expect(stored.firstName).toBe("Avery");
    expect(stored.lastName).toBe("Stone");
  });

  it("rejects an email change and an empty body at the schema boundary", async () => {
    const input = credentials();
    const register = await api.post(`${auth}/register`).send(input).expect(201);
    const session = sessionCookies(register.headers["set-cookie"]);

    // Email is not a field in updateProfileSchema: strict mode rejects it.
    await api.patch(`${account}/profile`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .send({ email: "moved@yourMate.test" })
      .expect("Content-Type", /application\/problem\+json/)
      .expect(422);

    // At least one of firstName/lastName is required.
    await api.patch(`${account}/profile`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .send({})
      .expect("Content-Type", /application\/problem\+json/)
      .expect(422);

    const stored = await db!.user.findUniqueOrThrow({
      where: { email: input.email.toLowerCase() },
    });
    expect(stored.email).toBe(input.email.toLowerCase());
  });

  it("creates then updates the same shipping address row", async () => {
    const input = credentials();
    const register = await api.post(`${auth}/register`).send(input).expect(201);
    const session = sessionCookies(register.headers["set-cookie"]);

    const created = await api.put(`${account}/address`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .send(addressBody())
      .expect(200);
    expect(created.body.address).toEqual({
      id: expect.any(String),
      ...addressBody(),
      line2: null,
      phone: null,
    });

    const listed = await api.get(`${account}/address`)
      .set("Cookie", `access_token=${session.access}`)
      .expect(200);
    expect(listed.body.items).toHaveLength(1);

    const updated = await api.put(`${account}/address`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .send(addressBody({ line2: "Apt 2B", phone: "5550100", state: "NV" }))
      .expect(200);
    expect(updated.body.address.id).toBe(created.body.address.id);
    expect(updated.body.address).toEqual({
      id: created.body.address.id,
      ...addressBody({ line2: "Apt 2B", phone: "5550100", state: "NV" }),
    });

    const count = await db!.address.count({
      where: { userId: (await db!.user.findUniqueOrThrow({
        where: { email: input.email.toLowerCase() },
      })).id },
    });
    expect(count).toBe(1);
  });

  it("rejects a STAFF token on the customer-only account routes", async () => {
    const staffEmail = `account-staff-${randomUUID()}@yourMate.test`;
    const staffPassword = randomBytes(24).toString("base64url");
    emails.push(staffEmail.toLowerCase());
    await db!.user.create({
      data: {
        email: staffEmail.toLowerCase(),
        passwordHash: await hashPassword(staffPassword, { algorithm: "argon2id" }),
        firstName: "Staff",
        lastName: "Account",
        role: "STAFF",
      },
    });

    const login = await api.post(`${auth}/login`)
      .send({ email: staffEmail, password: staffPassword, portal: "staff" })
      .expect(200);
    const session = sessionCookies(login.headers["set-cookie"]);

    await api.patch(`${account}/profile`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .send({ firstName: "Nope" })
      .expect("Content-Type", /application\/problem\+json/)
      .expect(403);

    await api.put(`${account}/address`)
      .set("Cookie", session.header)
      .set("X-CSRF-Token", session.csrf)
      .send(addressBody())
      .expect("Content-Type", /application\/problem\+json/)
      .expect(403);
  });
});
