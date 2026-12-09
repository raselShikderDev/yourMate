import { checkoutSchema, idempotencyKeySchema } from "../../features/checkout/schemas";
import type {
  CheckoutInput,
  CheckoutOrderItem,
  CheckoutResponse,
  ShippingMethod,
} from "../../features/checkout/types";
import { fixtureCurrentUser } from "./auth";
import { fixtureCartScope, fixtureEmptyCart, fixtureReadCart } from "./cart";
import { fixtureError, fixtureId, invalidField } from "./runtime";

const shippingPrices: Record<ShippingMethod, number> = {
  standard: 500,
  express: 1_500,
};

type PlacedOrder = {
  userId: string | null;
  customerEmail: string | null;
  input: CheckoutInput;
  summary: CheckoutResponse;
};

type CompletedRequest = {
  fingerprint: string;
  summary: CheckoutResponse;
};

const orders = new Map<string, PlacedOrder>();
const completed = new Map<string, CompletedRequest>();
// Pooled demo stock tracks units tied up or sold. Commit leaves them
// unavailable; cancellation is the only transition that restores them.
const unavailableUnits = new Map<string, number>();
const releasedOrders = new Set<string>();
let sequence = 100_245;

function sortedObject(value: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(value)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0));
}

function fingerprint(input: CheckoutInput): string {
  return JSON.stringify(sortedObject({
    ...input,
    address: sortedObject(input.address),
  }));
}

export function fixturePlacedOrders(): PlacedOrder[] {
  return structuredClone([...orders.values()]);
}

/** Called after the order fixture validates a cancellation transition. */
export function fixtureReleaseCheckoutReservation(orderNumber: string): void {
  const order = orders.get(orderNumber);
  if (!order || releasedOrders.has(orderNumber)) return;

  for (const { variantId, quantity } of order.summary.items) {
    const remaining = (unavailableUnits.get(variantId) ?? 0) - quantity;
    if (remaining > 0) unavailableUnits.set(variantId, remaining);
    else unavailableUnits.delete(variantId);
  }
  releasedOrders.add(orderNumber);
}

/**
 * Runs synchronously after the API delay so a second submission cannot
 * interleave between the idempotency check and the cart clear.
 */
export function fixtureCheckout(input: CheckoutInput, key: string): CheckoutResponse {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    throw fixtureError(422, "One or more request parameters failed validation", parsed.error.issues.map((issue) => ({
      field: ["body", ...issue.path].join("."),
      message: issue.message,
    })));
  }

  if (!idempotencyKeySchema.safeParse(key).success) {
    invalidField("headers.idempotency-key", "Provide a key of 1–128 characters");
  }

  const scope = fixtureCartScope();
  const cart = fixtureReadCart();
  const user = fixtureCurrentUser();
  const entryKey = JSON.stringify([user ? ["customer", user.id] : ["guest", cart.id], key]);
  const validated = parsed.data as CheckoutInput;
  const requestFingerprint = fingerprint(validated);
  const prior = completed.get(entryKey);

  if (prior) {
    if (prior.fingerprint !== requestFingerprint) {
      throw fixtureError(409, "This idempotency key was already used with a different checkout request");
    }
    return structuredClone(prior.summary);
  }

  if (cart.items.length === 0) invalidField("cart", "Add at least one item before checkout");
  if (!user && !parsed.data.email) {
    invalidField("body.email", "Provide an email address for guest checkout");
  }

  const shortSkus = cart.items
    .filter((line) => !line.isAvailable || line.available - (unavailableUnits.get(line.variantId) ?? 0) < line.quantity)
    .map((line) => line.sku);
  if (shortSkus.length > 0) {
    throw fixtureError(409, `One or more cart lines cannot be fulfilled: ${shortSkus.join(", ")}`);
  }

  const shippingCents = shippingPrices[parsed.data.shippingMethod];
  const totalCents = cart.subtotalCents + shippingCents;
  if (!Number.isSafeInteger(totalCents) || totalCents < 0 || totalCents > 2_147_483_647) {
    invalidField("cart", "Cart total exceeds the supported order amount");
  }

  const items: CheckoutOrderItem[] = cart.items.map((line) => ({
    variantId: line.variantId,
    productName: line.productName,
    sku: line.sku,
    unitPriceCents: line.unitPriceCents,
    quantity: line.quantity,
    totalCents: line.lineTotalCents,
  }));

  const orderNumber = `SM-${sequence}`;
  const summary: CheckoutResponse = {
    id: fixtureId(8, sequence),
    orderNumber,
    status: "pending",
    paymentStatus: "paid",
    currency: "USD",
    shippingMethod: parsed.data.shippingMethod,
    subtotalCents: cart.subtotalCents,
    shippingCents,
    taxCents: 0,
    discountCents: 0,
    totalCents,
    items,
    createdAt: new Date().toISOString(),
  };

  sequence += 1;
  for (const line of items) {
    unavailableUnits.set(line.variantId, (unavailableUnits.get(line.variantId) ?? 0) + line.quantity);
  }
  orders.set(orderNumber, {
    userId: user?.id ?? null,
    customerEmail: user?.email ?? null,
    input: validated,
    summary,
  });
  completed.set(entryKey, { fingerprint: requestFingerprint, summary });
  fixtureEmptyCart(scope);
  return structuredClone(summary);
}