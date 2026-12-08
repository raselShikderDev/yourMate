import { Prisma, ProductStatus, Role } from "@prisma/client";
import {
  ConflictError,
  ForbiddenError,
  InternalServerError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../lib/errors.js";
import {
  createOpaqueToken,
  hashOpaqueToken,
  isOpaqueToken,
} from "../../lib/ids.js";
import { prisma } from "../../lib/prisma.js";
import * as repository from "./repository.js";
import type { AddCartItemInput } from "./schemas.js";

export const cartLifetimeMs = 30 * 24 * 60 * 60 * 1000;

/** Values come from verified auth middleware and the HttpOnly cart cookie. */
export type CartIdentity = {
  customerId?: string;
  guestToken?: string;
};

export type CartItemDto = {
  variantId: string;
  productId: string;
  productName: string;
  slug: string;
  variantName: string;
  sku: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  available: number;
  isAvailable: boolean;
};

export type CartDto = {
  id: string;
  currency: "USD";
  items: CartItemDto[];
  itemCount: number;
  subtotalCents: number;
};

/** Cookie material is internal and must never be included in the JSON body. */
export type CartResult = {
  cart: CartDto;
  newGuestToken?: string;
};

type ResolvedCart = {
  cartId: string;
  newGuestToken?: string;
};

type CartMutation =
  | { kind: "add"; variantId: string; quantity: number }
  | { kind: "update"; variantId: string; quantity: number }
  | { kind: "remove"; variantId: string };

const transactionOptions = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
  maxWait: 5_000,
  timeout: 10_000,
};

/**
 * Leave room for express shipping within PostgreSQL's signed Int range.
 * Checked on writes so an oversized cart is not persisted by this service.
 */
const maxSubtotalCents = 2_147_483_647 - 1_500;

function toCartDto(cart: repository.CartRow): CartDto {
  const items = cart.items.map((item): CartItemDto => {
    const available = item.variant.inventoryLevels.reduce(
      (sum, level) => sum + level.onHand - level.reserved,
      0,
    );

    return {
      variantId: item.variantId,
      productId: item.variant.product.id,
      productName: item.variant.product.name,
      slug: item.variant.product.slug,
      variantName: item.variant.name,
      sku: item.variant.sku,
      unitPriceCents: item.variant.priceCents,
      quantity: item.quantity,
      lineTotalCents: item.variant.priceCents * item.quantity,
      available,
      isAvailable:
        item.variant.product.status === ProductStatus.ACTIVE &&
        available >= item.quantity,
    };
  });

  return {
    id: cart.id,
    currency: "USD",
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents: items.reduce((sum, item) => sum + item.lineTotalCents, 0),
  };
}

function assertTotalFits(cart: CartDto): void {
  if (
    !Number.isSafeInteger(cart.subtotalCents) ||
    cart.subtotalCents < 0 ||
    cart.subtotalCents > maxSubtotalCents
  ) {
    throw new ValidationError(
      [{ field: "cart", message: "Cart total exceeds the supported order amount" }],
      "Reduce the cart total before proceeding",
    );
  }
}

async function assertCustomer(
  tx: Prisma.TransactionClient,
  customerId: string,
): Promise<void> {
  const user = await repository.findCustomer(tx, customerId);

  if (!user) {
    throw new UnauthorizedError("Account no longer exists");
  }

  if (user.role !== Role.CUSTOMER) {
    throw new ForbiddenError("Customer access is required");
  }
}

async function createGuest(
  tx: Prisma.TransactionClient,
): Promise<ResolvedCart> {
  const token = createOpaqueToken();
  const session = await repository.createGuestCart(
    tx,
    hashOpaqueToken(token),
    new Date(Date.now() + cartLifetimeMs),
  );

  if (!session.cart) {
    throw new InternalServerError("Unable to initialize cart");
  }

  return {
    cartId: session.cart.id,
    newGuestToken: token,
  };
}

async function resolveCart(
  tx: Prisma.TransactionClient,
  identity: CartIdentity,
): Promise<ResolvedCart> {
  if (identity.customerId) {
    await repository.lockCartScopes(tx, [
      repository.customerCartScope(identity.customerId),
    ]);
    await assertCustomer(tx, identity.customerId);

    const cart = await repository.ensureCustomerCart(tx, identity.customerId);
    return { cartId: cart.id };
  }

  if (!isOpaqueToken(identity.guestToken)) {
    return createGuest(tx);
  }

  const tokenHash = hashOpaqueToken(identity.guestToken);
  await repository.lockCartScopes(tx, [repository.guestCartScope(tokenHash)]);

  const session = await repository.findGuestSession(tx, tokenHash);

  if (
    session &&
    session.customerId === null &&
    session.expiresAt > new Date() &&
    session.cart
  ) {
    return { cartId: session.cart.id };
  }

  // Never convert an owned session into a guest session or expose its cart.
  if (
    session &&
    session.customerId === null &&
    session.expiresAt <= new Date()
  ) {
    if (session.cart) {
      await repository.lockCartRows(tx, [session.cart.id]);
    }
    await repository.deleteGuestSession(tx, session.id);
  }

  // An expired, missing, or unusable token starts a fresh guest cart.
  return createGuest(tx);
}

async function readCart(
  tx: Prisma.TransactionClient,
  cartId: string,
): Promise<CartDto> {
  const cart = await repository.findCart(tx, cartId);

  if (!cart) {
    throw new NotFoundError("Cart not found");
  }

  return toCartDto(cart);
}

async function assertPurchasable(
  tx: Prisma.TransactionClient,
  variantId: string,
  quantity: number,
): Promise<void> {
  const variant = await repository.findVariant(tx, variantId);

  if (!variant || variant.product.status !== ProductStatus.ACTIVE) {
    throw new NotFoundError("Product variant is unavailable");
  }

  const available = variant.inventoryLevels.reduce(
    (sum, level) => sum + level.onHand - level.reserved,
    0,
  );

  if (available < quantity) {
    throw new ConflictError("Insufficient stock for the requested quantity", {
      shortSkus: [variant.sku],
      available,
    });
  }
}

async function mutateCart(
  identity: CartIdentity,
  mutation: CartMutation,
): Promise<CartResult> {
  return prisma.$transaction(async (tx) => {
    const resolved = await resolveCart(tx, identity);
    await repository.lockCartRows(tx, [resolved.cartId]);

    if (mutation.kind === "remove") {
      // Removal is idempotent and also works for archived or out-of-stock items.
      await repository.deleteCartItem(tx, resolved.cartId, mutation.variantId);
    } else {
      const existing = await repository.findCartItem(
        tx,
        resolved.cartId,
        mutation.variantId,
      );

      if (mutation.kind === "update" && !existing) {
        throw new NotFoundError("Cart item not found");
      }

      const quantity = mutation.kind === "add"
        ? (existing?.quantity ?? 0) + mutation.quantity
        : mutation.quantity;

      if (quantity < 1 || quantity > 10) {
        throw new ValidationError([{
          field: "body.quantity",
          message: "A cart line must contain between 1 and 10 units",
        }]);
      }

      await assertPurchasable(tx, mutation.variantId, quantity);
      await repository.writeCartItem(
        tx,
        resolved.cartId,
        mutation.variantId,
        quantity,
      );
    }

    await repository.touchCart(tx, resolved.cartId);
    const cart = await readCart(tx, resolved.cartId);

    // Removing a line must remain possible if later price changes made a
    // previously valid cart exceed the supported order amount.
    if (mutation.kind !== "remove") {
      assertTotalFits(cart);
    }

    return { cart, newGuestToken: resolved.newGuestToken };
  }, transactionOptions);
}

export async function getCart(identity: CartIdentity): Promise<CartResult> {
  return prisma.$transaction(async (tx) => {
    const resolved = await resolveCart(tx, identity);
    await repository.lockCartRows(tx, [resolved.cartId]);

    return {
      cart: await readCart(tx, resolved.cartId),
      newGuestToken: resolved.newGuestToken,
    };
  }, transactionOptions);
}

export function addCartItem(
  identity: CartIdentity,
  input: AddCartItemInput,
): Promise<CartResult> {
  return mutateCart(identity, {
    kind: "add",
    variantId: input.variantId,
    quantity: input.quantity,
  });
}

export function updateCartItem(
  identity: CartIdentity,
  variantId: string,
  quantity: number,
): Promise<CartResult> {
  return mutateCart(identity, { kind: "update", variantId, quantity });
}

export function removeCartItem(
  identity: CartIdentity,
  variantId: string,
): Promise<CartResult> {
  return mutateCart(identity, { kind: "remove", variantId });
}

/**
 * Called only after successful customer authentication.
 *
 * Merge sums quantities up to 10 and preserves lines even if stock or product
 * status changed. Cart responses flag those lines; checkout must revalidate.
 * Deleting the guest session atomically deletes its cart and invalidates its
 * token. Concurrent replays cannot apply the same guest cart twice.
 *
 * Returns true only when a live guest cart was merged.
 */
export async function mergeGuestCart(
  customerId: string,
  guestToken: string | undefined,
): Promise<boolean> {
  if (!isOpaqueToken(guestToken)) return false;

  const tokenHash = hashOpaqueToken(guestToken);

  return prisma.$transaction(async (tx) => {
    await repository.lockCartScopes(tx, [
      repository.customerCartScope(customerId),
      repository.guestCartScope(tokenHash),
    ]);

    await assertCustomer(tx, customerId);
    const session = await repository.findGuestSession(tx, tokenHash);

    if (!session || session.customerId !== null || !session.cart) {
      return false;
    }

    if (session.expiresAt <= new Date()) {
      await repository.lockCartRows(tx, [session.cart.id]);
      await repository.deleteGuestSession(tx, session.id);
      return false;
    }

    const customerCart = await repository.ensureCustomerCart(tx, customerId);
    await repository.lockCartRows(tx, [customerCart.id, session.cart.id]);

    const guestCart = await repository.findCart(tx, session.cart.id);
    if (!guestCart) {
      throw new InternalServerError("Guest cart disappeared during merge");
    }

    for (const item of guestCart.items) {
      const existing = await repository.findCartItem(
        tx,
        customerCart.id,
        item.variantId,
      );

      await repository.writeCartItem(
        tx,
        customerCart.id,
        item.variantId,
        Math.min(10, (existing?.quantity ?? 0) + item.quantity),
      );
    }

    // Do not drop customer or guest lines merely because a price changed.
    // The resulting cart remains editable; checkout will validate its total.
    await repository.touchCart(tx, customerCart.id);
    await repository.deleteGuestSession(tx, session.id);

    return true;
  }, transactionOptions);
}