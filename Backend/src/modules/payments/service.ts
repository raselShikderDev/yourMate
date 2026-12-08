import { PaymentStatus } from "@prisma/client";
import { paymentProvider } from "../../lib/payments/provider.js";
import { NotFoundError, UnauthorizedError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";

/**
 * Confirm a payment after the gateway reports it settled asynchronously.
 *
 * Maps the gateway transaction id back to the order's PaymentRecord and, on
 * success, marks it PAID. Idempotent: replaying a confirmation for an already
 * PAID record is a no-op.
 */
export async function confirmPayment(
  transactionId: string,
  succeeded: boolean,
): Promise<{ orderId: string; status: PaymentStatus }> {
  const record = await prisma.paymentRecord.findFirst({
    where: { transactionId },
    select: { id: true, orderId: true, status: true },
  });
  if (!record) {
    throw new NotFoundError("Payment not found for this transaction");
  }

  if (!succeeded || record.status === PaymentStatus.PAID) {
    return { orderId: record.orderId, status: record.status };
  }

  const updated = await prisma.paymentRecord.update({
    where: { id: record.id },
    data: { status: PaymentStatus.PAID },
    select: { orderId: true, status: true },
  });
  return { orderId: updated.orderId, status: updated.status };
}

/**
 * Handle a gateway webhook. Verifies the signature, then confirms the mapped
 * payment. Returns the resulting payment state.
 */
export async function handlePaymentWebhook(
  rawBody: string,
  signatureHeader: string | undefined,
): Promise<{ received: true; orderId: string | null; status: PaymentStatus }> {
  const provider = paymentProvider as typeof paymentProvider & {
    verifyWebhook?: (raw: string, sig: string) => { id: string; succeeded: boolean };
  };
  if (typeof provider.verifyWebhook !== "function") {
    // The simulated provider settles synchronously and has no webhooks.
    return { received: true, orderId: null, status: PaymentStatus.PAID };
  }

  if (!signatureHeader) {
    throw new UnauthorizedError("Missing webhook signature");
  }

  let verified: { id: string; succeeded: boolean };
  try {
    verified = provider.verifyWebhook(rawBody, signatureHeader);
  } catch {
    // A bad or replayed signature is an authentication failure, not a server error.
    throw new UnauthorizedError("Invalid webhook signature");
  }
  const result = await confirmPayment(verified.id, verified.succeeded);
  return { received: true, orderId: result.orderId, status: result.status };
}
