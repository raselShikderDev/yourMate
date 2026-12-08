import { randomUUID } from "node:crypto";
import { IdempotencyState, Prisma, ProductStatus, Role } from "@prisma/client";
import { hashCanonicalJson } from "../../lib/canonical-json.js";
import {
  ConflictError,
  ForbiddenError,
  InternalServerError,
  UnauthorizedError,
  ValidationError,
} from "../../lib/errors.js";
import { hashOpaqueToken, isOpaqueToken } from "../../lib/ids.js";
import { paymentProvider } from "../../lib/payments/provider.js";
import { prisma } from "../../lib/prisma.js";
import { computeTaxCents } from "./tax.js";
import * as carts from "../cart/repository.js";
import type { CartIdentity } from "../cart/service.js";
import { reserveInventory } from "../inventory/inventory.service.js";
import * as checkout from "./repository.js";
import {
  checkoutResponseSchema,
  type CheckoutInput,
  type CheckoutOrderItem,
  type CheckoutResponse,
  type CheckoutResult,
} from "./schemas.js";

const shippingPrices = { standard: 500, express: 1500 } as const;
const maxDatabaseInt = 2_147_483_647;

type CheckoutOwner =
  | { kind: "customer"; id: string; scope: string }
  | { kind: "guest"; tokenHash: string; scope: string };

function emptyCart(): ValidationError {
  return new ValidationError(
    [{ field: "cart", message: "Add at least one item before checking out" }],
    "Cart is empty",
  );
}

function resolveOwner(identity: CartIdentity): CheckoutOwner {
  if (identity.customerId) {
    return {
      kind: "customer",
      id: identity.customerId,
      scope: carts.customerCartScope(identity.customerId),
    };
  }
  if (!isOpaqueToken(identity.guestToken)) throw emptyCart();

  const tokenHash = hashOpaqueToken(identity.guestToken);
  return { kind: "guest", tokenHash, scope: carts.guestCartScope(tokenHash) };
}

async function findCheckoutCart(
  tx: Prisma.TransactionClient,
  owner: CheckoutOwner,
): Promise<string> {
  if (owner.kind === "customer") {
    const cart = await carts.ensureCustomerCart(tx, owner.id);
    return cart.id;
  }

  const session = await carts.findGuestSession(tx, owner.tokenHash);
  if (
    !session?.cart ||
    session.customerId !== null ||
    session.expiresAt <= new Date()
  ) {
    throw emptyCart();
  }
  return session.cart.id;
}

export async function placeOrder(
  identity: CartIdentity,
  key: string,
  input: CheckoutInput,
): Promise<CheckoutResult> {
  const owner = resolveOwner(identity);
  const keyIdentity = { scope: owner.scope, key };
  const requestHash = hashCanonicalJson(input);

  return prisma.$transaction(async (tx) => {
    const inserted = await checkout.claimKey(tx, keyIdentity, requestHash, randomUUID());

    if (!inserted) {
      const previous = await checkout.lockKey(tx, keyIdentity);
      if (!previous) throw new InternalServerError("Checkout key could not be loaded");

      if (previous.requestHash !== requestHash) {
        throw new ConflictError("Idempotency key was already used for a different request");
      }

      if (previous.state === IdempotencyState.IN_PROGRESS) {
        throw new ConflictError("Checkout already in progress");
      }

      if (previous.state !== IdempotencyState.COMPLETED) {
        throw new ConflictError("Checkout did not complete; retry with a new idempotency key");
      }

      const parsed = checkoutResponseSchema.safeParse(previous.responseBody);
      if (previous.responseStatus !== 201 || !parsed.success) {
        throw new InternalServerError("Stored checkout response is invalid");
      }

      // Verify the original owner before returning a stored response. In
      // particular, a guest token invalidated by login cannot replay it.
      await carts.lockCartScopes(tx, [owner.scope]);
      if (owner.kind === "customer") {
        await assertCustomer(tx, owner.id);
      } else {
        await findCheckoutCart(tx, owner);
      }

      return { status: 201, body: parsed.data, replayed: true };
    }

    await carts.lockCartScopes(tx, [owner.scope]);
    if (owner.kind === "customer") await assertCustomer(tx, owner.id);

    const cartId = await findCheckoutCart(tx, owner);
    await carts.lockCartRows(tx, [cartId]);
    const cart = await carts.findCart(tx, cartId);
    if (!cart?.items.length) throw emptyCart();

    if (owner.kind === "guest" && !input.email) {
      throw new ValidationError([
        { field: "body.email", message: "An email address is required for guest checkout" },
      ]);
    }

    const inactiveSkus = cart.items
      .filter(({ variant }) => variant.product.status !== ProductStatus.ACTIVE)
      .map(({ variant }) => variant.sku);
    if (inactiveSkus.length > 0) {
      throw new ConflictError("One or more products are no longer available", {
        shortSkus: inactiveSkus,
      });
    }

    const items: CheckoutOrderItem[] = cart.items.map(({ variant, quantity }) => ({
      variantId: variant.id,
      productName: variant.product.name,
      sku: variant.sku,
      unitPriceCents: variant.priceCents,
      quantity,
      totalCents: variant.priceCents * quantity,
    }));
    const subtotalCents = items.reduce((sum, item) => sum + item.totalCents, 0);
    const shippingCents = shippingPrices[input.shippingMethod];
    // Tax is charged on the merchandise subtotal for the destination country.
    const taxCents = computeTaxCents(subtotalCents, input.address.country);
    const totalCents = subtotalCents + shippingCents + taxCents;
    if (
      items.some((item) => item.unitPriceCents < 0) ||
      !Number.isSafeInteger(totalCents) ||
      totalCents > maxDatabaseInt
    ) {
      throw new ValidationError(
        [{ field: "cart", message: "Cart total exceeds the supported order amount" }],
        "Reduce the cart total before proceeding",
      );
    }

    const id = randomUUID();
    await reserveInventory(
      tx,
      items.map((item) => ({
        variantId: item.variantId,
        sku: item.sku,
        quantity: item.quantity,
      })),
      id,
    );

    const orderNumber = await checkout.nextOrderNumber(tx);
    // Charge through the configured gateway (real Stripe when configured, the
    // simulated provider otherwise). A synchronous "paid"/"failed" result is
    // written straight to the PaymentRecord; a real gateway returns "pending"
    // and confirms asynchronously via webhook.
    const intent = await paymentProvider.createPayment({
      orderId: id,
      amountCents: totalCents,
      currency: "usd",
    });
    const paymentStatus = intent.status;
    const order = await checkout.createOrder(tx, {
      id,
      orderNumber,
      customerId: owner.kind === "customer" ? owner.id : null,
      guestEmail: owner.kind === "guest" ? input.email ?? null : null,
      address: input.address,
      shippingMethod: input.shippingMethod,
      subtotalCents,
      shippingCents,
      taxCents,
      totalCents,
      items,
      paymentStatus,
      paymentProvider: intent.provider,
      paymentTransactionId: intent.transactionId,
    });

    const body: CheckoutResponse = {
      id,
      orderNumber,
      status: "pending",
      paymentStatus,
      currency: "USD",
      shippingMethod: input.shippingMethod,
      subtotalCents,
      shippingCents,
      taxCents,
      totalCents,
      items,
      createdAt: order.createdAt.toISOString(),
    };
    await checkout.clearCart(tx, cartId);
    await checkout.completeKey(tx, keyIdentity, body);

    return { status: 201, body, replayed: false };
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    maxWait: 5_000,
    timeout: 10_000,
  });
}

async function assertCustomer(tx: Prisma.TransactionClient, id: string): Promise<void> {
  const user = await carts.findCustomer(tx, id);
  if (!user) throw new UnauthorizedError("Account no longer exists");
  if (user.role !== Role.CUSTOMER) throw new ForbiddenError("Customer access is required");
}