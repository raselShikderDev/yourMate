export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
  "refunded",
] as const;

export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

// Keep this map in sync with Backend/src/orders/order-state.ts.
export const ALLOWED: Readonly<Record<OrderStatusValue, readonly OrderStatusValue[]>> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped"],
  shipped: ["delivered"],
  delivered: ["completed"],
  // A completed order can be refunded by staff; a refund is terminal.
  completed: ["refunded"],
  cancelled: [],
  refunded: [],
};

export function canTransition(from: OrderStatusValue, to: OrderStatusValue): boolean {
  return ALLOWED[from].includes(to);
}