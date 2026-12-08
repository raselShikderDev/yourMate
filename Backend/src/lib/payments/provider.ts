import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";

/**
 * Payment gateway seam.
 *
 * Checkout calls `createPayment` for the order total; the returned status is
 * what the order's PaymentRecord is written with. The `simulated` provider
 * settles synchronously (no external service or credentials), keeping the
 * default flow self-contained. When `PAYMENT_PROVIDER=stripe` and a secret
 * key are configured, the `stripe` provider creates a PaymentIntent and the
 * payment is confirmed asynchronously by the webhook (`verifyWebhook`).
 */
export type PaymentStatus = "paid" | "failed" | "pending";

export type CreatePaymentInput = {
  orderId: string;
  amountCents: number;
  currency: string;
};

export type PaymentIntent = {
  provider: string;
  status: PaymentStatus;
  transactionId: string;
};

export type RefundResult = {
  provider: string;
  refunded: boolean;
  refundId: string;
};

export type RefundInput = {
  transactionId: string;
  /** Partial refund amount; omit to refund the full captured amount. */
  amountCents?: number;
};

export interface PaymentProvider {
  readonly name: string;
  createPayment(input: CreatePaymentInput): Promise<PaymentIntent>;
  /** Issue a refund against a previously captured payment. */
  refund(input: RefundInput): Promise<RefundResult>;
}

const simulatedProvider: PaymentProvider = {
  name: "simulated",
  async createPayment({ orderId, amountCents }) {
    const paid = env.SIMULATED_PAYMENT_MODE === "auto_paid";
    return {
      provider: "simulated",
      status: paid ? "paid" : "failed",
      transactionId: `sim_${paid ? "paid" : "fail"}_${orderId}_${amountCents}`,
    };
  },
  async refund({ transactionId }) {
    return {
      provider: "simulated",
      refunded: true,
      refundId: `sim_refund_${transactionId}`,
    };
  },
};

function stripeHeaders(secret: string): Record<string, string> {
  return {
    Authorization: `Bearer ${secret}`,
    "Content-Type": "application/x-www-form-urlencoded",
  };
}

/** Build a Stripe webhook signature header the way Stripe signs events. */
function signWebhook(payload: string, secret: string, timestamp: number): string {
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

export interface StripeProvider extends PaymentProvider {
  verifyWebhook: (raw: string, sig: string) => { id: string; succeeded: boolean };
}

function createStripeProvider(secret: string): StripeProvider {
  const apiBase = env.STRIPE_API_BASE;

  return {
    name: "stripe",
    async createPayment({ orderId, amountCents, currency }) {
      const body = new URLSearchParams({
        amount: String(amountCents),
        currency,
        // Attach our order id so the webhook can map the confirmation back.
        "metadata[orderId]": orderId,
        "automatic_payment_methods[enabled]": "true",
      });

      const response = await fetch(`${apiBase}/payment_intents`, {
        method: "POST",
        headers: stripeHeaders(secret),
        body,
      });

      const payload = (await response.json()) as {
        id?: string;
        status?: string;
        error?: { message?: string };
      };

      if (!response.ok || !payload.id) {
        throw new Error(
          `Stripe payment intent failed: ${payload.error?.message ?? response.status}`,
        );
      }

      return {
        provider: "stripe",
        // The intent is not settled until the webhook confirms it.
        status: "pending",
        transactionId: payload.id,
      };
    },
    async refund({ transactionId, amountCents }) {
      const params = new URLSearchParams({ payment_intent: transactionId });
      if (amountCents !== undefined) {
        params.set("amount", String(amountCents));
      }

      const response = await fetch(`${apiBase}/refunds`, {
        method: "POST",
        headers: stripeHeaders(secret),
        body: params,
      });

      const payload = (await response.json()) as {
        id?: string;
        status?: string;
        error?: { message?: string };
      };

      if (!response.ok || !payload.id) {
        throw new Error(`Stripe refund failed: ${payload.error?.message ?? response.status}`);
      }

      return {
        provider: "stripe",
        refunded: payload.status === "succeeded",
        refundId: payload.id,
      };
    },
    verifyWebhook(rawBody, signatureHeader) {
      const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
      if (!webhookSecret) {
        throw new Error("STRIPE_WEBHOOK_SECRET is required to verify webhooks");
      }

      const parts = new Map(
        signatureHeader.split(",").map((entry) => {
          const [key, value] = entry.split("=");
          return [key.trim(), (value ?? "").trim()] as const;
        }),
      );
      const timestamp = Number(parts.get("t"));
      const provided = parts.get("v1");
      if (!Number.isFinite(timestamp) || !provided) {
        throw new Error("Malformed webhook signature header");
      }

      // Reject stale events to limit replay exposure.
      const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - timestamp);
      if (ageSeconds > 300) {
        throw new Error("Webhook timestamp is outside the allowed window");
      }

      const expected = createHmac("sha256", webhookSecret)
        .update(`${timestamp}.${rawBody}`)
        .digest();

      const expectedHex = Buffer.from(expected);
      const providedBuf = Buffer.from(provided, "hex");
      if (expectedHex.length !== providedBuf.length || !timingSafeEqual(expectedHex, providedBuf)) {
        throw new Error("Invalid webhook signature");
      }

      const event = JSON.parse(rawBody) as {
        type?: string;
        data?: { object?: { id?: string; status?: string } };
      };
      const intent = event.data?.object ?? {};

      return {
        id: intent.id ?? "",
        succeeded:
          event.type === "payment_intent.succeeded" || intent.status === "succeeded",
      };
    },
  };
}

/** Select the configured payment provider; falls back to simulated. */
export function createPaymentProvider(): PaymentProvider {
  if (env.PAYMENT_PROVIDER === "stripe" && env.STRIPE_SECRET_KEY) {
    return createStripeProvider(env.STRIPE_SECRET_KEY);
  }
  return simulatedProvider;
}

export const paymentProvider = createPaymentProvider();
export { signWebhook };
