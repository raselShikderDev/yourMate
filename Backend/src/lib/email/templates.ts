/**
 * Transactional email templates.
 *
 * Bodies are built from the order snapshot so a send never depends on a later
 * database read. Money is formatted from integer cents to keep it exact.
 */

export type OrderConfirmationItem = {
  productName: string;
  quantity: number;
  totalCents: number;
};

export type OrderConfirmationInput = {
  to: string;
  orderNumber: string;
  totalCents: number;
  items: OrderConfirmationItem[];
};

export type OrderStatusChangeInput = {
  to: string;
  orderNumber: string;
  status: string;
};

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

/** Format integer cents as a USD amount, e.g. 1234 -> "$12.34". */
export function formatCents(cents: number): string {
  const negative = cents < 0;
  const absolute = Math.abs(cents);
  const dollars = Math.floor(absolute / 100);
  const remainder = String(absolute % 100).padStart(2, "0");
  return `${negative ? "-" : ""}$${dollars}.${remainder}`;
}

const STATUS_COPY: Record<string, string> = {
  confirmed: "Your order has been confirmed and is being prepared.",
  processing: "We’re picking and packing your order.",
  shipped: "Your order is on its way.",
  delivered: "Your order has been delivered. Thanks for shopping with us.",
  completed: "Your order is complete. Thanks for shopping with us.",
  cancelled: "Your order has been cancelled.",
  refunded: "Your order has been refunded.",
};

export function buildOrderConfirmation(input: OrderConfirmationInput): EmailMessage {
  const lines = input.items
    .map(({ productName, quantity, totalCents }) =>
      `- ${productName} × ${quantity} — ${formatCents(totalCents)}`,
    )
    .join("\n");
  const rows = input.items
    .map(
      ({ productName, quantity, totalCents }) =>
        `<tr><td>${productName} × ${quantity}</td><td align="right">${formatCents(totalCents)}</td></tr>`,
    )
    .join("");

  const text = [
    `Thanks for your order ${input.orderNumber}.`,
    "",
    "Items:",
    lines,
    "",
    `Total: ${formatCents(input.totalCents)}`,
  ].join("\n");

  const html = [
    `<p>Thanks for your order <strong>${input.orderNumber}</strong>.</p>`,
    "<table>",
    rows,
    `<tr><td><strong>Total</strong></td><td align="right"><strong>${formatCents(input.totalCents)}</strong></td></tr>`,
    "</table>",
  ].join("");

  return {
    to: input.to,
    subject: `Your order ${input.orderNumber} is confirmed`,
    text,
    html,
  };
}

export function buildOrderStatusChange(input: OrderStatusChangeInput): EmailMessage {
  const copy = STATUS_COPY[input.status] ?? `Your order status is now ${input.status}.`;
  const text = `Your order ${input.orderNumber} is now ${input.status}. ${copy}`;
  const html = `<p>Your order <strong>${input.orderNumber}</strong> is now <strong>${input.status}</strong>. ${copy}</p>`;
  return {
    to: input.to,
    subject: `Order ${input.orderNumber} is ${input.status}`,
    text,
    html,
  };
}
