import {
  IdempotencyState,
  OrderStatus,
  PaymentStatus,
  ShippingMethod,
  type Prisma,
} from "@prisma/client";
import { InternalServerError } from "../../lib/errors.js";
import type {
  CheckoutInput,
  CheckoutOrderItem,
  CheckoutResponse,
} from "./schemas.js";

type KeyIdentity = {
  scope: string;
  key: string;
};

type LockedKey = {
  requestHash: string;
  state: IdempotencyState;
  responseStatus: number | null;
  responseBody: Prisma.JsonValue | null;
};

export async function claimKey(
  tx: Prisma.TransactionClient,
  identity: KeyIdentity,
  requestHash: string,
  id: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    INSERT INTO "idempotency_keys"
      ("id", "scope", "key", "request_hash", "state", "created_at", "updated_at")
    VALUES
      (${id}, ${identity.scope}, ${identity.key}, ${requestHash},
       'IN_PROGRESS', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT ("scope", "key") DO NOTHING
    RETURNING "id"
  `;
  return rows.length === 1;
}

export async function lockKey(
  tx: Prisma.TransactionClient,
  identity: KeyIdentity,
): Promise<LockedKey | null> {
  const rows = await tx.$queryRaw<LockedKey[]>`
    SELECT
      "request_hash" AS "requestHash",
      "state",
      "response_status" AS "responseStatus",
      "response_body" AS "responseBody"
    FROM "idempotency_keys"
    WHERE "scope" = ${identity.scope} AND "key" = ${identity.key}
    FOR UPDATE
  `;
  return rows[0] ?? null;
}

export async function completeKey(
  tx: Prisma.TransactionClient,
  identity: KeyIdentity,
  response: CheckoutResponse,
): Promise<void> {
  await tx.idempotencyKey.update({
    where: { scope_key: identity },
    data: {
      state: IdempotencyState.COMPLETED,
      responseStatus: 201,
      responseBody: response,
    },
  });
}

export async function nextOrderNumber(tx: Prisma.TransactionClient): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ number: bigint }>>`
    SELECT nextval('"yourMate_order_number_seq"') AS "number"
  `;
  const row = rows[0];
  if (!row) throw new InternalServerError("Could not generate an order number");
  return `SM-${row.number}`;
}

type OrderWrite = {
  id: string;
  orderNumber: string;
  customerId: string | null;
  guestEmail: string | null;
  address: CheckoutInput["address"];
  shippingMethod: CheckoutInput["shippingMethod"];
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  items: CheckoutOrderItem[];
  paymentStatus: CheckoutResponse["paymentStatus"];
  paymentProvider: string;
  paymentTransactionId: string;
};

export async function createOrder(
  tx: Prisma.TransactionClient,
  order: OrderWrite,
): Promise<{ createdAt: Date }> {
  const address = await tx.address.create({
    data: {
      userId: order.customerId,
      fullName: order.address.fullName,
      line1: order.address.line1,
      line2: order.address.line2,
      city: order.address.city,
      state: order.address.state,
      postalCode: order.address.postalCode,
      country: order.address.country,
      phone: order.address.phone,
    },
    select: { id: true },
  });

  return tx.order.create({
    data: {
      id: order.id,
      orderNumber: order.orderNumber,
      userId: order.customerId,
      guestEmail: order.guestEmail,
      shippingAddressId: address.id,
      shippingMethod: order.shippingMethod === "express"
        ? ShippingMethod.EXPRESS
        : ShippingMethod.STANDARD,
      status: OrderStatus.PENDING,
      subtotalCents: order.subtotalCents,
      shippingCents: order.shippingCents,
      taxCents: order.taxCents,
      totalCents: order.totalCents,
      items: {
        create: order.items.map((item) => ({
          variantId: item.variantId,
          productName: item.productName,
          sku: item.sku,
          unitPriceCents: item.unitPriceCents,
          quantity: item.quantity,
          totalCents: item.totalCents,
        })),
      },
      statusHistories: {
        create: { fromStatus: null, toStatus: OrderStatus.PENDING },
      },
      paymentRecords: {
        create: {
          amountCents: order.totalCents,
          status: order.paymentStatus === "paid"
            ? PaymentStatus.PAID
            : order.paymentStatus === "pending"
              ? PaymentStatus.PENDING
              : PaymentStatus.FAILED,
          provider: order.paymentProvider,
          transactionId: order.paymentTransactionId,
        },
      },
    },
    select: { createdAt: true },
  });
}

export async function clearCart(tx: Prisma.TransactionClient, cartId: string): Promise<void> {
  await tx.cartItem.deleteMany({ where: { cartId } });
  await tx.cart.update({
    where: { id: cartId },
    data: { updatedAt: new Date() },
    select: { id: true },
  });
}
