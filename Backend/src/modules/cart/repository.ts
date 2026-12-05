import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";

const cartInclude = {
  items: {
    orderBy: { variantId: "asc" },
    include: {
      variant: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              status: true,
            },
          },
          inventoryLevels: {
            select: {
              onHand: true,
              reserved: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

export type CartRow = Prisma.CartGetPayload<{
  include: typeof cartInclude;
}>;

export function customerCartScope(customerId: string): string {
  return `yourMate:cart:customer:${customerId}`;
}

export function guestCartScope(tokenHash: string): string {
  return `yourMate:cart:guest:${tokenHash}`;
}

/**
 * Lock identities before finding or creating carts. All callers acquiring
 * multiple identities must use this helper, which sorts them consistently.
 *
 * Checkout must follow the same lock order: identity, cart, inventory.
 * Cast PostgreSQL's void return value to text for Prisma deserialization.
 */
export async function lockCartScopes(
  tx: Prisma.TransactionClient,
  scopes: string[],
): Promise<void> {
  const orderedScopes = [...new Set(scopes)].sort();

  for (const scope of orderedScopes) {
    const key = createHash("sha256").update(scope).digest().readBigInt64BE(0);

    await tx.$queryRaw<Array<{ acquired: string }>>`
      SELECT pg_advisory_xact_lock(${key}::bigint)::text AS acquired
    `;
  }
}

export async function lockCartRows(
  tx: Prisma.TransactionClient,
  cartIds: string[],
): Promise<void> {
  const ids = [...new Set(cartIds)].sort();
  if (ids.length === 0) return;

  await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "carts"
    WHERE "id" IN (${Prisma.join(ids)})
    ORDER BY "id"
    FOR UPDATE
  `;
}

export function findCustomer(tx: Prisma.TransactionClient, userId: string) {
  return tx.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
}

export function findGuestSession(
  tx: Prisma.TransactionClient,
  cartTokenHash: string,
) {
  return tx.cartSession.findUnique({
    where: { cartTokenHash },
    include: { cart: { select: { id: true } } },
  });
}

export function createGuestCart(
  tx: Prisma.TransactionClient,
  cartTokenHash: string,
  expiresAt: Date,
) {
  return tx.cartSession.create({
    data: {
      cartTokenHash,
      expiresAt,
      cart: { create: {} },
    },
    include: { cart: { select: { id: true } } },
  });
}

export function ensureCustomerCart(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  return tx.cart.upsert({
    where: { userId },
    create: { userId },
    update: {},
    select: { id: true },
  });
}

export function findCart(
  tx: Prisma.TransactionClient,
  cartId: string,
): Promise<CartRow | null> {
  return tx.cart.findUnique({
    where: { id: cartId },
    include: cartInclude,
  });
}

export function findVariant(
  tx: Prisma.TransactionClient,
  variantId: string,
) {
  return tx.productVariant.findUnique({
    where: { id: variantId },
    include: {
      product: { select: { status: true } },
      inventoryLevels: {
        select: { onHand: true, reserved: true },
      },
    },
  });
}

export function findCartItem(
  tx: Prisma.TransactionClient,
  cartId: string,
  variantId: string,
) {
  return tx.cartItem.findUnique({
    where: { cartId_variantId: { cartId, variantId } },
  });
}

export function writeCartItem(
  tx: Prisma.TransactionClient,
  cartId: string,
  variantId: string,
  quantity: number,
) {
  return tx.cartItem.upsert({
    where: { cartId_variantId: { cartId, variantId } },
    create: { cartId, variantId, quantity },
    update: { quantity },
  });
}

export function deleteCartItem(
  tx: Prisma.TransactionClient,
  cartId: string,
  variantId: string,
) {
  return tx.cartItem.deleteMany({
    where: { cartId, variantId },
  });
}

export function touchCart(tx: Prisma.TransactionClient, cartId: string) {
  return tx.cart.update({
    where: { id: cartId },
    data: { updatedAt: new Date() },
    select: { id: true },
  });
}

/** The schema cascades session deletion to its cart and cart items. */
export function deleteGuestSession(
  tx: Prisma.TransactionClient,
  sessionId: string,
) {
  return tx.cartSession.delete({ where: { id: sessionId } });
}