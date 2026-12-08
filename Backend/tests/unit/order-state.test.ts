import { describe, expect, it } from "vitest";
import {
  ORDER_STATUSES,
  canTransition,
  type OrderStatusValue,
} from "../../src/orders/order-state.js";

const expectedEdges = new Set<string>([
  "pending:confirmed",
  "pending:cancelled",
  "confirmed:processing",
  "confirmed:cancelled",
  "processing:shipped",
  "shipped:delivered",
  "delivered:completed",
  // Staff can refund a completed order through the gateway.
  "completed:refunded",
]);

const pairs = ORDER_STATUSES.flatMap((from) =>
  ORDER_STATUSES.map((to): [OrderStatusValue, OrderStatusValue] => [from, to]),
);

describe("order state machine", () => {
  it.each(pairs)("%s → %s", (from, to) => {
    expect(canTransition(from, to)).toBe(expectedEdges.has(`${from}:${to}`));
  });
});