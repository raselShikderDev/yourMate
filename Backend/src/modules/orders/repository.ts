import type { OrderStatus, Prisma } from "@prisma/client";

export type OrderScope =
  | { kind: "customer"; userId: string }
  | { kind: "staff" };

type OrderSearch = {
  status?: OrderStatus;
  q?: string;
};

const summarySelect = {
  id: true,
  orderNumber: true,
  status: true,
  shippingMethod: true,
  subtotalCents: true,
  shippingCents: true,
  totalCents: true,
  createdAt: true,
  updatedAt: true,
  paymentRecords: {
    select: { status: true },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 1,
  },
} satisfies Prisma.OrderSelect;

const detailSelect = {
  ...summarySelect,
  guestEmail: true,
  shippingAddress: {
    select: {
      fullName: true,
      line1: true,
      line2: true,
      city: true,
      state: true,
      postalCode: true,
      country: true,
      phone: true,
    },
  },
  items: {
    select: {
      variantId: true,
      productName: true,
      sku: true,
      unitPriceCents: true,
      quantity: true,
      totalCents: true,
    },
    orderBy: [{ sku: "asc" }, { id: "asc" }],
  },
  statusHistories: {
    select: { id: true, fromStatus: true, toStatus: true, reason: true, createdAt: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
  statusLogs: {
    select: {
      id: true,
      date: true,
      time: true,
      action: true,
      note: true,
      status: true,
      total: true,
      paymentStatus: true,
      createdAt: true,
      user: { select: { id: true, firstName: true, lastName: true, email: true } }
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  },
} satisfies Prisma.OrderSelect;

export type OrderSummaryRow = Prisma.OrderGetPayload<{ select: typeof summarySelect }>;
export type OrderDetailRow = Prisma.OrderGetPayload<{ select: typeof detailSelect }>;

function orderWhere(scope: OrderScope, search: OrderSearch): Prisma.OrderWhereInput {
  if (scope.kind === "customer") return { userId: scope.userId };

  const where: Prisma.OrderWhereInput = { status: search.status };
  if (search.q) {
    const contains = search.q.replace(/[\\%_]/g, "\\$&");
    where.OR = [
      { orderNumber: { contains, mode: "insensitive" } },
      { guestEmail: { contains, mode: "insensitive" } },
      { user: { is: { email: { contains, mode: "insensitive" } } } },
    ];
  }
  return where;
}

export async function readOrderPage(
  tx: Prisma.TransactionClient,
  scope: OrderScope,
  page: number,
  pageSize: number,
  search: OrderSearch = {},
): Promise<{ rows: OrderSummaryRow[]; total: number }> {
  const where = orderWhere(scope, search);
  const total = await tx.order.count({ where });
  const rows = await tx.order.findMany({
    where,
    select: summarySelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
  return { rows, total };
}

export function readOrder(
  tx: Prisma.TransactionClient,
  scope: OrderScope,
  orderNumber: string,
): Promise<OrderDetailRow | null> {
  return tx.order.findFirst({
    where: {
      orderNumber,
      ...(scope.kind === "customer" ? { userId: scope.userId } : {}),
    },
    select: detailSelect,
  });
}

export async function lockOrder(
  tx: Prisma.TransactionClient,
  scope: OrderScope,
  orderNumber: string,
): Promise<boolean> {
  const rows = scope.kind === "customer"
    ? await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "orders"
        WHERE "order_number" = ${orderNumber} AND "user_id" = ${scope.userId}
        FOR UPDATE
      `
    : await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "orders"
        WHERE "order_number" = ${orderNumber}
        FOR UPDATE
      `;

  return rows.length === 1;
}

export async function recordOrderTransition(
  tx: Prisma.TransactionClient,
  input: {
    orderId: string;
    orderNumber: string;
    actorUserId: string;
    actorIp: string | null;
    from: OrderStatus;
    to: OrderStatus;
    reason: string;
  },
): Promise<void> {
  await tx.order.update({
    where: { id: input.orderId },
    data: { status: input.to },
    select: { id: true },
  });

  await tx.orderStatusHistory.create({
    data: {
      orderId: input.orderId,
      changedByUserId: input.actorUserId,
      fromStatus: input.from,
      toStatus: input.to,
      reason: input.reason,
    },
  });

  await tx.auditLog.create({
    data: {
      userId: input.actorUserId,
      action: "order.status_transition",
      entityType: "order",
      entityId: input.orderId,
      ipAddress: input.actorIp,
      metadata: {
        orderNumber: input.orderNumber,
        from: input.from.toLowerCase(),
        to: input.to.toLowerCase(),
        reason: input.reason,
      },
    },
  });
}

export async function recordOrderStatusLog(
  tx: Prisma.TransactionClient,
  input: {
    orderId: string;
    userId: string;
    action: string;
    note: string;
    status: string;
    total: number | null;
    paymentStatus: string | null;
  },
): Promise<void> {
  const now = new Date();
  await tx.orderStatusLog.create({
    data: {
      orderId: input.orderId,
      date: now,
      time: now,
      userId: input.userId,
      action: input.action,
      note: input.note,
      status: input.status,
      total: input.total,
      paymentStatus: input.paymentStatus,
    },
  });
}
