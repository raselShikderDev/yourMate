import { Prisma, TicketAuthorRole, TicketStatus } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import type {
  CreateTicketInput,
  ReplyInput,
  TicketQuery,
  TicketTransitionInput,
} from "./schemas.js";

/** Public ticket status on the wire is lowercase. */
function publicStatus(status: TicketStatus) {
  return status.toLowerCase();
}

type TicketListRow = Prisma.SupportTicketGetPayload<{
  select: typeof listSelect;
}>;

const listSelect = {
  id: true,
  subject: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { messages: true } },
} satisfies Prisma.SupportTicketSelect;

type TicketDetailRow = Prisma.SupportTicketGetPayload<{
  select: typeof detailSelect;
}>;

const detailSelect = {
  id: true,
  subject: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  messages: {
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, authorRole: true, body: true, createdAt: true },
  },
  statusLogs: {
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      fromStatus: true,
      toStatus: true,
      reason: true,
      createdAt: true,
      actor: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  },
} satisfies Prisma.SupportTicketSelect;

function toListDto(row: TicketListRow) {
  return {
    id: row.id,
    subject: row.subject,
    status: publicStatus(row.status),
    messageCount: row._count.messages,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type TicketListItemDto = ReturnType<typeof toListDto>;
export type TicketPageDto = {
  items: TicketListItemDto[];
  total: number;
  page: number;
  pageSize: number;
};

function toDetailDto(row: TicketDetailRow) {
  return {
    id: row.id,
    subject: row.subject,
    status: publicStatus(row.status),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    messages: row.messages.map((message) => ({
      id: message.id,
      authorRole: message.authorRole.toLowerCase(),
      body: message.body,
      createdAt: message.createdAt.toISOString(),
    })),
    statusLogs: row.statusLogs.map((log) => ({
      id: log.id,
      fromStatus: log.fromStatus ? publicStatus(log.fromStatus) : null,
      toStatus: publicStatus(log.toStatus),
      reason: log.reason,
      createdAt: log.createdAt.toISOString(),
      actor: log.actor
        ? {
            id: log.actor.id,
            firstName: log.actor.firstName,
            lastName: log.actor.lastName,
            email: log.actor.email,
          }
        : null,
    })),
  };
}

export type TicketDetailDto = ReturnType<typeof toDetailDto>;

/** Record a ticket status log and matching audit log within a transaction. */
async function recordTicketStatusLog(
  tx: Prisma.TransactionClient,
  input: {
    ticketId: string;
    fromStatus: TicketStatus | null;
    toStatus: TicketStatus;
    actorUserId: string | null;
    reason: string | null;
    ip: string | null;
  },
): Promise<void> {
  await tx.ticketStatusLog.create({
    data: {
      ticketId: input.ticketId,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      actorUserId: input.actorUserId,
      reason: input.reason,
    },
  });
  await tx.auditLog.create({
    data: {
      userId: input.actorUserId,
      action: "ticket.status_transition",
      entityType: "support_ticket",
      entityId: input.ticketId,
      ipAddress: input.ip,
      metadata: {
        from: input.fromStatus ? input.fromStatus.toLowerCase() : null,
        to: input.toStatus.toLowerCase(),
        reason: input.reason,
      },
    },
  });
}

/** Customer: open a new support ticket with an initial message. */
export async function createTicket(
  userId: string,
  input: CreateTicketInput,
): Promise<TicketDetailDto> {
  const ticket = await prisma.supportTicket.create({
    data: {
      userId,
      subject: input.subject,
      status: TicketStatus.OPEN,
      messages: {
        create: { authorId: userId, authorRole: TicketAuthorRole.CUSTOMER, body: input.body },
      },
      statusLogs: {
        create: {
          fromStatus: null,
          toStatus: TicketStatus.OPEN,
          actorUserId: userId,
          reason: "Ticket opened",
        },
      },
    },
    select: detailSelect,
  });
  return toDetailDto(ticket);
}

/** Customer: list their own tickets. */
export async function listCustomerTickets(
  userId: string,
  query: TicketQuery,
): Promise<TicketPageDto> {
  const where: Prisma.SupportTicketWhereInput = {
    userId,
    ...(query.status ? { status: query.status.toUpperCase() as TicketStatus } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.supportTicket.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: listSelect,
    }),
    prisma.supportTicket.count({ where }),
  ]);
  return { items: rows.map(toListDto), total, page: query.page, pageSize: query.pageSize };
}

/** Staff: list all tickets, optionally filtered by status. */
export async function listAllTickets(query: TicketQuery): Promise<TicketPageDto> {
  const where: Prisma.SupportTicketWhereInput = query.status
    ? { status: query.status.toUpperCase() as TicketStatus }
    : {};
  const [rows, total] = await Promise.all([
    prisma.supportTicket.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: listSelect,
    }),
    prisma.supportTicket.count({ where }),
  ]);
  return { items: rows.map(toListDto), total, page: query.page, pageSize: query.pageSize };
}

/** Owner or staff: fetch one ticket with its thread. */
export async function getTicket(
  ticketId: string,
  viewer: { userId: string; isStaff: boolean },
): Promise<TicketDetailDto> {
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    select: { ...detailSelect, userId: true },
  });
  if (!ticket) throw new NotFoundError("Ticket not found");
  if (!viewer.isStaff && ticket.userId !== viewer.userId) {
    throw new NotFoundError("Ticket not found");
  }
  return toDetailDto(ticket);
}

/** Customer or staff: append a message to a ticket. */
export async function replyToTicket(
  ticketId: string,
  viewer: { userId: string; isStaff: boolean },
  input: ReplyInput,
): Promise<TicketDetailDto> {
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    select: { userId: true, status: true },
  });
  if (!ticket) throw new NotFoundError("Ticket not found");
  if (!viewer.isStaff && ticket.userId !== viewer.userId) {
    throw new NotFoundError("Ticket not found");
  }
  if (ticket.status === TicketStatus.CLOSED) {
    throw new ConflictError("A closed ticket cannot receive new replies");
  }

  const movesToInProgress = viewer.isStaff && ticket.status === TicketStatus.OPEN;
  await prisma.$transaction(async (tx) => {
    await tx.ticketMessage.create({
      data: {
        ticketId,
        authorId: viewer.userId,
        authorRole: viewer.isStaff ? TicketAuthorRole.STAFF : TicketAuthorRole.CUSTOMER,
        body: input.body,
      },
    });
    // A staff reply moves an open ticket into in-progress.
    if (movesToInProgress) {
      await tx.supportTicket.update({
        where: { id: ticketId },
        data: { status: TicketStatus.IN_PROGRESS },
      });
      await recordTicketStatusLog(tx, {
        ticketId,
        fromStatus: TicketStatus.OPEN,
        toStatus: TicketStatus.IN_PROGRESS,
        actorUserId: viewer.userId,
        reason: input.reason ?? "Reply received",
        ip: null,
      });
    }
  });

  return getTicket(ticketId, viewer);
}

/** Staff: move a ticket through its lifecycle. */
export async function transitionTicket(
  ticketId: string,
  input: TicketTransitionInput,
  actor: { userId: string | null; ip: string | null },
): Promise<TicketDetailDto> {
  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    select: { status: true },
  });
  if (!ticket) throw new NotFoundError("Ticket not found");

  const to = input.to.toUpperCase() as TicketStatus;
  if (ticket.status === to) {
    throw new ConflictError(`Ticket is already ${input.to}`);
  }
  // Disallow reopening a closed ticket (terminal) and moving backwards out of closed.
  if (ticket.status === TicketStatus.CLOSED) {
    throw new ConflictError("A closed ticket cannot change status");
  }

  await prisma.$transaction(async (tx) => {
    await tx.supportTicket.update({ where: { id: ticketId }, data: { status: to } });
    await recordTicketStatusLog(tx, {
      ticketId,
      fromStatus: ticket.status,
      toStatus: to,
      actorUserId: actor.userId,
      reason: input.reason,
      ip: actor.ip,
    });
  });
  return getTicket(ticketId, { userId: "", isStaff: true });
}
