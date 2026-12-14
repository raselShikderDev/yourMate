import { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import { mailer, trySend } from "../../lib/email/mailer.js";
import { paymentProvider } from "../../lib/payments/provider.js";
import { prisma } from "../../lib/prisma.js";
import { ALLOWED, canTransition, type OrderStatusValue } from "../../orders/order-state.js";
import { settleOrderInventory } from "../inventory/order-inventory.service.js";
import * as orders from "./repository.js";
import type { CustomerOrderQuery, StaffOrderQuery } from "./schemas.js";

const databaseStatus = {
  pending: OrderStatus.PENDING,
  confirmed: OrderStatus.CONFIRMED,
  processing: OrderStatus.PROCESSING,
  shipped: OrderStatus.SHIPPED,
  delivered: OrderStatus.DELIVERED,
  completed: OrderStatus.COMPLETED,
  cancelled: OrderStatus.CANCELLED,
  refunded: OrderStatus.REFUNDED,
} satisfies Record<OrderStatusValue, OrderStatus>;

function publicStatus(status: OrderStatus): Lowercase<OrderStatus> {
  return status.toLowerCase() as Lowercase<OrderStatus>;
}

function orderSummary(row: orders.OrderSummaryRow) {
  const payment = row.paymentRecords[0]?.status;
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    status: publicStatus(row.status),
    paymentStatus: payment ? (payment.toLowerCase() as Lowercase<typeof payment>) : null,
    currency: "USD" as const,
    shippingMethod: row.shippingMethod === "EXPRESS" ? "express" as const : "standard" as const,
    subtotalCents: row.subtotalCents,
    shippingCents: row.shippingCents,
    totalCents: row.totalCents,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function orderDetail(row: orders.OrderDetailRow, scope: orders.OrderScope) {
  return {
    ...orderSummary(row),
    ...(scope.kind === "staff" ? { guestEmail: row.guestEmail } : {}),
    address: row.shippingAddress,
    items: row.items,
    statusHistory: row.statusHistories.map(({ id, fromStatus, toStatus, reason, createdAt }) => ({
      id,
      fromStatus: fromStatus === null ? null : publicStatus(fromStatus),
      toStatus: publicStatus(toStatus),
      reason: scope.kind === "staff" ? reason : null,
      createdAt: createdAt.toISOString(),
    })),
    // Status change logs are staff-only: they record who changed an order and
    // are never exposed to the customer's own view.
    statusLogs: scope.kind === "staff"
      ? row.statusLogs.map(({ id, date, time, action, note, status, total, paymentStatus, createdAt, user }) => ({
        id,
        date: date.toISOString().split("T")[0],
        time: time.toISOString().split("T")[1].slice(0, 5),
        action,
        note,
        status,
        total,
        paymentStatus,
        createdAt: createdAt.toISOString(),
        user,
      }))
      : [],
  };
}

export type OrderSummaryDto = ReturnType<typeof orderSummary>;
export type OrderDetailDto = ReturnType<typeof orderDetail>;

export type OrderPageDto = {
  items: OrderSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
};

// Reads use RepeatableRead for a consistent page. Neon's transaction-mode
// pooler can take >2s (Prisma's default maxWait) to hand back a connection on a
// cold pool, which surfaced as P2028 "unable to start a transaction"; raise
// maxWait/timeout so a cold start is tolerated instead of 500-ing.
const readOptions = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
  maxWait: 15_000,
  timeout: 20_000,
};
const customerScope = (userId: string): orders.OrderScope => ({ kind: "customer", userId });
const staffScope: orders.OrderScope = { kind: "staff" };

export function listCustomerOrders(userId: string, query: CustomerOrderQuery): Promise<OrderPageDto> {
  return prisma.$transaction(async (tx) => {
    const { rows, total } = await orders.readOrderPage(
      tx, customerScope(userId), query.page, query.pageSize,
    );
    return { items: rows.map(orderSummary), total, page: query.page, pageSize: query.pageSize };
  }, readOptions);
}

export function listStaffOrders(query: StaffOrderQuery): Promise<OrderPageDto> {
  const pageSize = 20;
  return prisma.$transaction(async (tx) => {
    const { rows, total } = await orders.readOrderPage(tx, staffScope, query.page, pageSize, {
      status: query.status === undefined ? undefined : databaseStatus[query.status],
      q: query.q,
    });
    return { items: rows.map(orderSummary), total, page: query.page, pageSize };
  }, readOptions);
}

async function requireOrder(
  tx: Prisma.TransactionClient,
  scope: orders.OrderScope,
  orderNumber: string,
): Promise<orders.OrderDetailRow> {
  const row = await orders.readOrder(tx, scope, orderNumber);
  if (!row) throw new NotFoundError("Order not found");
  return row;
}

export function getCustomerOrder(userId: string, orderNumber: string): Promise<OrderDetailDto> {
  const scope = customerScope(userId);
  return prisma.$transaction(async (tx) => {
    return orderDetail(await requireOrder(tx, scope, orderNumber), scope);
  }, readOptions);
}

export function getStaffOrder(orderNumber: string): Promise<OrderDetailDto> {
  return prisma.$transaction(async (tx) => {
    return orderDetail(await requireOrder(tx, staffScope, orderNumber), staffScope);
  }, readOptions);
}

type Actor = { userId: string; ip: string | null };
type Change = { orderNumber: string; to: OrderStatusValue; reason: string };

/**
 * Refund the order's payment through the configured gateway.
 *
 * Called outside the state-machine transaction: a gateway call must not be
 * rolled back by a local DB failure, and vice versa. The gateway refund is
 * idempotent, and we only request a refund when the recorded payment is still
 * PAID, so a retry after a partial failure does not double-charge.
 */
async function requestOrderRefund(orderId: string): Promise<void> {
  const record = await prisma.paymentRecord.findFirst({
    where: { orderId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, status: true, transactionId: true },
  });
  if (!record) {
    throw new ConflictError("Order has no payment to refund");
  }
  if (record.status === PaymentStatus.REFUNDED) {
    return;
  }
  if (record.status !== PaymentStatus.PAID || !record.transactionId) {
    throw new ConflictError("Only a paid order can be refunded");
  }

  const result = await paymentProvider.refund({ transactionId: record.transactionId });
  if (!result.refunded) {
    throw new ConflictError("The gateway did not accept the refund");
  }
  await prisma.paymentRecord.update({
    where: { id: record.id },
    data: { status: PaymentStatus.REFUNDED },
  });
}

function transition(
  scope: orders.OrderScope,
  actor: Actor,
  change: Change,
): Promise<OrderDetailDto> {
  return prisma.$transaction(async (tx) => {
    // Apply ownership to the locking query too: unrelated orders are never locked.
    if (!(await orders.lockOrder(tx, scope, change.orderNumber))) {
      throw new NotFoundError("Order not found");
    }

    const row = await requireOrder(tx, scope, change.orderNumber);
    const from = publicStatus(row.status);
    const { to } = change;

    if (!canTransition(from, to)) {
      throw new ConflictError(`An order cannot move from ${from} to ${to}`, {
        currentStatus: from,
        allowedTransitions: ALLOWED[from],
      });
    }

    if (from === "confirmed" && to === "processing") {
      await settleOrderInventory(tx, row.id, row.items, "commit");
    } else if (to === "cancelled") {
      await settleOrderInventory(tx, row.id, row.items, "release");
    }

    await orders.recordOrderTransition(tx, {
      orderId: row.id,
      orderNumber: row.orderNumber,
      actorUserId: actor.userId,
      actorIp: actor.ip,
      from: row.status,
      to: databaseStatus[to],
      reason: change.reason,
    });

    // Create detailed status log entry
    await orders.recordOrderStatusLog(tx, {
      orderId: row.id,
      userId: actor.userId,
      action: `Shipping edited`,
      note: `Shipping Status: ${publicStatus(row.status)} → ${to}`,
      status: to,
      total: row.totalCents,
      paymentStatus: row.paymentRecords[0]?.status.toLowerCase() || null,
    });

    return orderDetail(await requireOrder(tx, scope, change.orderNumber), scope);
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: 5_000,
    timeout: 10_000,
  });
}

/**
 * Move an order to its next status. For a refund, the gateway call is issued
 * before recording the terminal state so a failed refund leaves the order
 * unchanged.
 */
export async function applyOrderTransition(
  scope: orders.OrderScope,
  actor: Actor,
  change: Change,
): Promise<OrderDetailDto> {
  if (change.to === "refunded") {
    const orderId = await prisma.$transaction(async (tx) => {
      if (!(await orders.lockOrder(tx, scope, change.orderNumber))) {
        throw new NotFoundError("Order not found");
      }
      const row = await requireOrder(tx, scope, change.orderNumber);
      const from = publicStatus(row.status);
      if (!canTransition(from, change.to)) {
        throw new ConflictError(`An order cannot move from ${from} to ${change.to}`, {
          currentStatus: from,
          allowedTransitions: ALLOWED[from],
        });
      }
      return row.id;
    }, {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5_000,
      timeout: 10_000,
    });

    await requestOrderRefund(orderId);
  }

  const detail = await transition(scope, actor, change);

  // Notify the customer of the status change (best-effort, after commit). The
  // order detail already carries the guest email for staff; customers get their
  // own email. Skipped when there is no address to send to.
  const recipient = await recipientForOrderDetail(detail);
  if (recipient) {
    await trySend(() => mailer.sendOrderStatusChange({
      to: recipient,
      orderNumber: detail.orderNumber,
      status: detail.status,
    }));
  }

  return detail;
}

/** Resolve the email a status notification goes to for a transitioned order. */
async function recipientForOrderDetail(detail: OrderDetailDto): Promise<string | null> {
  if (detail.guestEmail) return detail.guestEmail;
  const order = await prisma.order.findUnique({
    where: { orderNumber: detail.orderNumber },
    select: { user: { select: { email: true } } },
  });
  return order?.user?.email ?? null;
}

export function cancelCustomerOrder(actor: Actor, orderNumber: string): Promise<OrderDetailDto> {
  return applyOrderTransition(customerScope(actor.userId), actor, {
    orderNumber,
    to: "cancelled",
    reason: "Cancelled by customer",
  });
}

export function transitionStaffOrder(actor: Actor, change: Change): Promise<OrderDetailDto> {
  return applyOrderTransition(staffScope, actor, change);
}