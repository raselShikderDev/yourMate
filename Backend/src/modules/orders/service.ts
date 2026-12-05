import { OrderStatus, Prisma } from "@prisma/client";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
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

const readOptions = { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead };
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

    return orderDetail(await requireOrder(tx, scope, change.orderNumber), scope);
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: 5_000,
    timeout: 10_000,
  });
}

export function cancelCustomerOrder(actor: Actor, orderNumber: string): Promise<OrderDetailDto> {
  return transition(customerScope(actor.userId), actor, {
    orderNumber,
    to: "cancelled",
    reason: "Cancelled by customer",
  });
}

export function transitionStaffOrder(actor: Actor, change: Change): Promise<OrderDetailDto> {
  return transition(staffScope, actor, change);
}