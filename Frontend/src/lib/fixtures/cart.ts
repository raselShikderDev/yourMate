import { z } from "zod";
import type { CartDto, CartItemDto } from "../../features/cart/types";
import { fixtureCurrentUser } from "./auth";
import { fixtureVariant } from "./catalog";
import { fixtureError, fixtureId, invalidField } from "./runtime";

type FixtureCart = { id: string; lines: Map<string, number> };

const guest = fixtureId(6, 1);
const carts = new Map<string, FixtureCart>();
const uuid = z.string().uuid();
let nextCart = 1;

function cartFor(scope: string): FixtureCart {
  const existing = carts.get(scope);
  if (existing) return existing;
  const cart = { id: fixtureId(7, nextCart++), lines: new Map<string, number>() };
  carts.set(scope, cart);
  return cart;
}

export function fixtureCartScope(): string {
  const user = fixtureCurrentUser();
  if (user?.role === "STAFF") throw fixtureError(403, "Customer access is required");
  return user?.id ?? guest;
}

function toDto(cart: FixtureCart): CartDto {
  const items: CartItemDto[] = [];
  for (const [variantId, quantity] of [...cart.lines].sort(([left], [right]) => left.localeCompare(right))) {
    const record = fixtureVariant(variantId);
    if (!record) throw new Error(`Missing fixture variant: ${variantId}`);
    const { product, variant } = record;
    items.push({
      variantId, productId: product.id, productName: product.name, slug: product.slug,
      variantName: variant.name, sku: variant.sku, unitPriceCents: variant.priceCents, quantity,
      lineTotalCents: variant.priceCents * quantity,
      available: variant.available,
      isAvailable: variant.available >= quantity,
    });
  }
  return {
    id: cart.id,
    currency: "USD",
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents: items.reduce((sum, item) => sum + item.lineTotalCents, 0),
  };
}

export function fixtureReadCart(): CartDto {
  return toDto(cartFor(fixtureCartScope()));
}

export function fixtureEmptyCart(scope: string): void {
  cartFor(scope).lines.clear();
}

export function fixtureMergeGuestCart(customerId: string): void {
  const guestCart = carts.get(guest);
  if (!guestCart) return;

  const customerCart = cartFor(customerId);
  for (const [variantId, quantity] of guestCart.lines) {
    customerCart.lines.set(variantId, Math.min(10, (customerCart.lines.get(variantId) ?? 0) + quantity));
  }
  carts.delete(guest);
}

export function fixtureWriteCart(
  kind: "add" | "update" | "remove",
  variantId: string,
  requested?: number,
): CartDto {
  const scope = fixtureCartScope();
  if (!uuid.safeParse(variantId).success) {
    invalidField(kind === "add" ? "body.variantId" : "params.variantId", "Provide a valid variant ID");
  }

  const cart = cartFor(scope);
  if (kind === "remove") {
    cart.lines.delete(variantId);
    return toDto(cart);
  }

  if (requested === undefined || !Number.isInteger(requested) || requested < 1 || requested > 10) {
    invalidField("body.quantity", "A cart line must contain between 1 and 10 units");
  }
  const current = cart.lines.get(variantId);
  if (kind === "update" && current === undefined) throw fixtureError(404, "Cart item not found");

  const quantity = kind === "add" ? (current ?? 0) + requested : requested;
  if (quantity > 10) invalidField("body.quantity", "A cart line must contain between 1 and 10 units");

  const variant = fixtureVariant(variantId)?.variant;
  if (!variant) throw fixtureError(404, "Product variant is unavailable");
  if (quantity > variant.available) throw fixtureError(409, "Insufficient stock for the requested quantity");

  const lines = new Map(cart.lines);
  lines.set(variantId, quantity);
  const result = toDto({ ...cart, lines });
  if (!Number.isSafeInteger(result.subtotalCents) || result.subtotalCents > 2_147_483_647 - 1_500) {
    invalidField("cart", "Cart total exceeds the supported order amount");
  }
  carts.set(scope, { ...cart, lines });
  return result;
}