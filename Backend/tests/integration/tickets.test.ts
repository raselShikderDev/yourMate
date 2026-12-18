import { randomUUID } from "node:crypto";
import { Role } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type Database = typeof import("../../src/lib/prisma.js").prisma;

let db: Database | undefined;
let customerId: string;
let staffId: string;
let otherCustomerId: string;

function database(): Database {
  if (!db) throw new Error("Test database was not initialized");
  return db;
}

function testDatabaseUrl(): string {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) throw new Error("Set TEST_DATABASE_URL to the isolated yourMate_test database");
  const parsed = new URL(value);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) || parsed.pathname !== "/yourMate_test") {
    throw new Error("Ticket tests require a PostgreSQL database named yourMate_test");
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

  ({ prisma: db } = await import("../../src/lib/prisma.js"));
  await database().$connect();

  customerId = (await database().user.create({
    data: {
      email: `${randomUUID()}@cust.example.test`,
      passwordHash: "x".repeat(64),
      firstName: "Ticket",
      lastName: "Customer",
      role: Role.CUSTOMER,
    },
  })).id;
  otherCustomerId = (await database().user.create({
    data: {
      email: `${randomUUID()}@other.example.test`,
      passwordHash: "x".repeat(64),
      firstName: "Other",
      lastName: "Customer",
      role: Role.CUSTOMER,
    },
  })).id;
  staffId = (await database().user.create({
    data: {
      email: `${randomUUID()}@staff.example.test`,
      passwordHash: "x".repeat(64),
      firstName: "Ticket",
      lastName: "Staff",
      role: Role.STAFF,
    },
  })).id;
}, 20_000);

afterAll(async () => {
  try {
    if (db) {
      await db.ticketMessage.deleteMany({
        where: { ticket: { userId: { in: [customerId, otherCustomerId] } } },
      });
      await db.supportTicket.deleteMany({ where: { userId: { in: [customerId, otherCustomerId] } } });
      await db.user.deleteMany({ where: { id: { in: [customerId, otherCustomerId, staffId] } } });
    }
  } finally {
    await db?.$disconnect();
  }
}, 20_000);

describe("support tickets", () => {
  it("lets a customer open a ticket and read it back", async () => {
    const { createTicket, getTicket } = await import("../../src/modules/tickets/service.js");
    const viewer = { userId: customerId, isStaff: false };
    const ticket = await createTicket(viewer.userId, {
      subject: "Where is my order?",
      body: "It has been a few days.",
    });

    expect(ticket.subject).toBe("Where is my order?");
    expect(ticket.status).toBe("open");
    expect(ticket.messages).toHaveLength(1);
    expect(ticket.messages[0]?.authorRole).toBe("customer");

    const fetched = await getTicket(ticket.id, viewer);
    expect(fetched.id).toBe(ticket.id);
    expect(fetched.messages[0]?.body).toBe("It has been a few days.");
  }, 20_000);

  it("lists a customer's own tickets but not another customer's", async () => {
    const { createTicket, getTicket, listCustomerTickets } = await import("../../src/modules/tickets/service.js");
    await createTicket(customerId, { subject: "A", body: "First." });
    const mine = await listCustomerTickets(customerId, { page: 1, pageSize: 20 });
    expect(mine.total).toBeGreaterThanOrEqual(1);
    expect(mine.items.every((item) => item.id)).toBe(true);

    const other = await getTicket(
      mine.items[0]!.id,
      { userId: otherCustomerId, isStaff: false },
    ).catch((error) => error);
    expect(other).toMatchObject({ status: 404 });
  }, 20_000);

  it("lets staff reply, moving an open ticket to in_progress", async () => {
    const { createTicket, replyToTicket } = await import("../../src/modules/tickets/service.js");
    const ticket = await createTicket(customerId, { subject: "Help", body: "Please." });
    const staff = { userId: staffId, isStaff: true };
    const replied = await replyToTicket(ticket.id, staff, { body: "On it now." });

    expect(replied.status).toBe("in_progress");
    expect(replied.messages.at(-1)?.authorRole).toBe("staff");
  }, 20_000);

  it("lets staff resolve a ticket and blocks further replies once closed", async () => {
    const { createTicket, replyToTicket, transitionTicket } = await import("../../src/modules/tickets/service.js");
    const ticket = await createTicket(customerId, { subject: "Fix", body: "Please." });
    const staff = { userId: staffId, isStaff: true };
    await replyToTicket(ticket.id, staff, { body: "Working." });

    const resolved = await transitionTicket(
      ticket.id,
      { to: "resolved", reason: "Fixed the issue" },
      { userId: staffId, ip: null },
    );
    expect(resolved.status).toBe("resolved");

    const closed = await transitionTicket(
      ticket.id,
      { to: "closed", reason: "Closing the ticket" },
      { userId: staffId, ip: null },
    );
    expect(closed.status).toBe("closed");

    await expect(
      replyToTicket(ticket.id, { userId: customerId, isStaff: false }, { body: "hello" }),
    ).rejects.toMatchObject({ status: 409 });
  }, 20_000);

  it("lets staff list every ticket", async () => {
    const { listAllTickets } = await import("../../src/modules/tickets/service.js");
    const all = await listAllTickets({ page: 1, pageSize: 50 });
    expect(all.total).toBeGreaterThanOrEqual(1);
    expect(all.items.length).toBeGreaterThanOrEqual(1);
  }, 20_000);

  it("records a status log with actor and reason when staff resolve a ticket", async () => {
    const { createTicket, replyToTicket, transitionTicket } = await import("../../src/modules/tickets/service.js");
    const ticket = await createTicket(customerId, { subject: "Logged", body: "Please." });
    const staff = { userId: staffId, isStaff: true };
    await replyToTicket(ticket.id, staff, { body: "Working." });

    const resolved = await transitionTicket(
      ticket.id,
      { to: "resolved", reason: "Fixed the issue" },
      { userId: staffId, ip: "10.0.0.1" },
    );

    expect(resolved.status).toBe("resolved");
    const log = resolved.statusLogs.find(
      (entry) => entry.toStatus === "resolved",
    );
    expect(log).toBeDefined();
    expect(log?.fromStatus).toBe("in_progress");
    expect(log?.reason).toBe("Fixed the issue");
    expect(log?.actor?.id).toBe(staffId);
    expect(log?.createdAt).toEqual(expect.any(String));

    // The resolve also writes an audit log row.
    const audit = await database().auditLog.findFirst({
      where: { action: "ticket.status_transition", entityId: ticket.id },
      orderBy: { createdAt: "desc" },
    });
    expect(audit).toMatchObject({
      userId: staffId,
      entityType: "support_ticket",
      ipAddress: "10.0.0.1",
    });
    expect(audit?.metadata).toMatchObject({
      from: "in_progress",
      to: "resolved",
      reason: "Fixed the issue",
    });
  }, 20_000);

  it("rejects a transition without a reason", async () => {
    const { ticketTransitionSchema } = await import("../../src/modules/tickets/schemas.js");
    const parsed = ticketTransitionSchema.safeParse({ to: "resolved" });
    expect(parsed.success).toBe(false);
    expect(ticketTransitionSchema.safeParse({ to: "resolved", reason: "  " }).success).toBe(false);
    expect(ticketTransitionSchema.safeParse({ to: "resolved", reason: "Fixed" }).success).toBe(true);
  }, 20_000);
});
