import { z } from "zod";
import type {
  OrderTransitionInput,
  StaffOrderDetailDto,
  StaffOrderQuery,
} from "../../features/admin/types";
import type {
  CustomerOrderQuery,
  OrderDetailDto,
  OrderHistoryDto,
  OrderPageDto,
  OrderSummaryDto,
} from "../../features/orders/types";
import { canTransition, ORDER_STATUSES, type OrderStatusValue } from "../order-state";
import { demoCustomer, fixtureRequireUser } from "./auth";
import { fixtureProduct } from "./catalog";
import { fixturePlacedOrders } from "./checkout";
import { fixtureError, fixtureId } from "./runtime";

type StoredOrder = {
  customerId: string | null;
  customerEmail: string | null;
  guestEmail: string | null;
  detail: OrderDetailDto;
};

type Scope = { kind: "customer"; userId: string } | { kind: "staff" };

const page = z.coerce.number().int().min(1).max(1_000_000).default(1);
const customerQuerySchema = z.object({
  page,
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
}).strict();

const staffQuerySchema = z.object({
  page,
  status: z.enum(ORDER_STATUSES).optional(),
  q: z.string().trim().max(120).optional(),
}).strict();

const paramsSchema = z.object({
  orderNumber: z.string().max(32).regex(/^SM-[0-9]+$/),
}).strict();

const transitionSchema = z.object({
  to: z.enum(ORDER_STATUSES),
  reason: z.string().trim().min(1).max(500),
}).strict();

function parse<S extends z.ZodTypeAny>(
  schema: S,
  input: unknown,
  source: "body" | "query" | "params",
): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw fixtureError(422, "One or more request parameters failed validation", result.error.issues.map((issue) => ({
      field: [source, ...issue.path].join("."),
      message: issue.message,
    })));
  }
  return result.data;
}

const statusPaths: Record<OrderStatusValue, readonly OrderStatusValue[]> = {
  pending: ["pending"],
  confirmed: ["pending", "confirmed"],
  processing: ["pending", "confirmed", "processing"],
  shipped: ["pending", "confirmed", "processing", "shipped"],
  delivered: ["pending", "confirmed", "processing", "shipped", "delivered"],
  completed: ["pending", "confirmed", "processing", "shipped", "delivered", "completed"],
  cancelled: ["pending", "confirmed", "cancelled"],
  refunded: ["pending", "confirmed", "processing", "shipped", "delivered", "completed", "refunded"],
};

const reasons: Record<OrderStatusValue, string | null> = {
  pending: null,
  confirmed: "Order verified",
  processing: "Warehouse began picking",
  shipped: "Handed to the shipping desk",
  delivered: "Delivery confirmed in demo",
  completed: "Order closed",
  cancelled: "Customer requested cancellation",
  refunded: "Order refunded",
};

const records = new Map<string, StoredOrder>();
let historySequence = 1;

function history(
  fromStatus: OrderStatusValue | null,
  toStatus: OrderStatusValue,
  createdAt: string,
  reason: string | null,
): OrderHistoryDto {
  return { id: fixtureId(10, historySequence++), fromStatus, toStatus, reason, createdAt };
}

function seedOrders(): void {
  const product = fixtureProduct("waypoint-daypack");
  const variant = product.variants.find((item) => item.isDefault) ?? product.variants[0];
  if (!variant) throw new Error("Waypoint Daypack needs at least one fixture variant");

  ORDER_STATUSES.forEach((status, index) => {
    const orderNumber = `SM-${100_220 + index}`;
    const path = statusPaths[status];
    const statusHistory = path.map((step, stepIndex) =>
      history(
        path[stepIndex - 1] ?? null,
        step,
        new Date(Date.UTC(2025, 9, 12 + index, 14 + stepIndex)).toISOString(),
        reasons[step],
      ),
    );

    // The shipped example is a guest order, visible only to staff.
    const isGuest = status === "shipped";
    const quantity = index % 2 === 0 ? 1 : 2;
    const subtotalCents = variant.priceCents * quantity;
    const shippingMethod = index % 2 === 0 ? "standard" : "express";
    const shippingCents = shippingMethod === "standard" ? 500 : 1_500;
    const createdAt = statusHistory[0]!.createdAt;
    const updatedAt = statusHistory.at(-1)!.createdAt;

    records.set(orderNumber, {
      customerId: isGuest ? null : demoCustomer.id,
      customerEmail: isGuest ? null : demoCustomer.email,
      guestEmail: isGuest ? "casey.morgan@example.com" : null,
      detail: {
        id: fixtureId(9, index + 1),
        orderNumber,
        status,
        paymentStatus: "paid",
        currency: "USD",
        shippingMethod,
        subtotalCents,
        shippingCents,
        totalCents: subtotalCents + shippingCents,
        createdAt,
        updatedAt,
        address: {
          fullName: isGuest ? "Casey Morgan" : `${demoCustomer.firstName} ${demoCustomer.lastName}`,
          line1: isGuest ? "8 Oak Avenue" : "214 Cedar Street",
          line2: isGuest ? null : "Apt 4B",
          city: "Austin",
          state: "TX",
          postalCode: "78701",
          country: "US",
          phone: null,
        },
        items: [{
          variantId: variant.id,
          productName: product.name,
          sku: variant.sku,
          unitPriceCents: variant.priceCents,
          quantity,
          totalCents: subtotalCents,
        }],
        statusHistory,
      },
    });
  });
}

let seeded = false;

function syncOrders(): void {
  if (!seeded) {
    seedOrders();
    seeded = true;
  }

  for (const { userId, customerEmail, input, summary } of fixturePlacedOrders()) {
    if (records.has(summary.orderNumber)) continue;
    const { address } = input;
    records.set(summary.orderNumber, {
      customerId: userId,
      customerEmail,
      guestEmail: userId === null ? input.email ?? null : null,
      detail: {
        ...summary,
        updatedAt: summary.createdAt,
        address: { ...address, line2: address.line2 ?? null, phone: address.phone ?? null },
        statusHistory: [history(null, "pending", summary.createdAt, null)],
      },
    });
  }
}

function visible(record: StoredOrder, scope: Scope): boolean {
  return scope.kind === "staff" || record.customerId === scope.userId;
}

function getRecord(scope: Scope, orderNumber: string): StoredOrder {
  syncOrders();
  const record = records.get(orderNumber);
  if (!record || !visible(record, scope)) throw fixtureError(404, "Order not found");
  return record;
}

function toSummary(detail: OrderDetailDto): OrderSummaryDto {
  return {
    id: detail.id,
    orderNumber: detail.orderNumber,
    status: detail.status,
    paymentStatus: detail.paymentStatus,
    currency: detail.currency,
    shippingMethod: detail.shippingMethod,
    subtotalCents: detail.subtotalCents,
    shippingCents: detail.shippingCents,
    totalCents: detail.totalCents,
    createdAt: detail.createdAt,
    updatedAt: detail.updatedAt,
  };
}

function toCustomerDetail(record: StoredOrder): OrderDetailDto {
  const detail = structuredClone(record.detail);
  detail.statusHistory = detail.statusHistory.map((event) => ({ ...event, reason: null }));
  return detail;
}

function toStaffDetail(record: StoredOrder): StaffOrderDetailDto {
  return { ...structuredClone(record.detail), guestEmail: record.guestEmail };
}

function readPage(scope: Scope, number: number, pageSize: number, filters?: StaffOrderQuery): OrderPageDto {
  syncOrders();
  const term = filters?.q?.toLowerCase();
  const matches = [...records.values()].filter((record) => {
    if (!visible(record, scope)) return false;
    if (filters?.status && record.detail.status !== filters.status) return false;
    if (!term) return true;

    return [record.detail.orderNumber, record.customerEmail, record.guestEmail]
      .some((value) => value?.toLowerCase().includes(term));
  });

  matches.sort((left, right) =>
    right.detail.createdAt.localeCompare(left.detail.createdAt) ||
    right.detail.id.localeCompare(left.detail.id),
  );

  const start = (number - 1) * pageSize;
  return {
    items: matches.slice(start, start + pageSize).map(({ detail }) => toSummary(detail)),
    total: matches.length,
    page: number,
    pageSize,
  };
}

function changeStatus(record: StoredOrder, to: OrderStatusValue, reason: string): void {
  const from = record.detail.status;
  if (!canTransition(from, to)) {
    throw fixtureError(409, `An order cannot move from ${from} to ${to}`);
  }

  if (to === "cancelled") {
    releaseCheckoutReservation(record.detail.orderNumber);
  }

  const updatedAt = new Date().toISOString();
  record.detail.statusHistory.push(history(from, to, updatedAt, reason));
  record.detail.status = to;
  record.detail.updatedAt = updatedAt;
}

// Fixture-only settlement. Legacy seed orders did not reserve live demo stock.
import { fixtureReleaseCheckoutReservation as releaseCheckoutReservation } from "./checkout";

function customerScope(): Scope {
  return { kind: "customer", userId: fixtureRequireUser("CUSTOMER").id };
}

function staffScope(): Scope {
  fixtureRequireUser("STAFF");
  return { kind: "staff" };
}

export function fixtureCustomerOrders(query: CustomerOrderQuery): OrderPageDto {
  const scope = customerScope();
  const options = parse(customerQuerySchema, query, "query");
  return readPage(scope, options.page, options.pageSize);
}

export function fixtureCustomerOrder(orderNumber: string): OrderDetailDto {
  const scope = customerScope();
  const params = parse(paramsSchema, { orderNumber }, "params");
  return toCustomerDetail(getRecord(scope, params.orderNumber));
}

export function fixtureCancelCustomerOrder(orderNumber: string): OrderDetailDto {
  const scope = customerScope();
  const params = parse(paramsSchema, { orderNumber }, "params");
  const record = getRecord(scope, params.orderNumber);
  changeStatus(record, "cancelled", "Cancelled by customer");
  return toCustomerDetail(record);
}

export function fixtureStaffOrders(query: StaffOrderQuery): OrderPageDto {
  const scope = staffScope();
  const options = parse(staffQuerySchema, query, "query");
  return readPage(scope, options.page, 20, options);
}

export function fixtureStaffOrder(orderNumber: string): StaffOrderDetailDto {
  const scope = staffScope();
  const params = parse(paramsSchema, { orderNumber }, "params");
  return toStaffDetail(getRecord(scope, params.orderNumber));
}

export function fixtureTransitionStaffOrder(
  orderNumber: string,
  input: OrderTransitionInput,
): StaffOrderDetailDto {
  const scope = staffScope();
  const params = parse(paramsSchema, { orderNumber }, "params");
  const { to, reason } = parse(transitionSchema, input, "body");
  const record = getRecord(scope, params.orderNumber);
  changeStatus(record, to, reason);
  return toStaffDetail(record);
}