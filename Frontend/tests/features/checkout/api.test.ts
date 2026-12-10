import { describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api/client";
import { placeOrder } from "@/features/checkout/api";
import type { CheckoutInput, CheckoutResponse } from "@/features/checkout/types";

const checkoutInputStub: CheckoutInput = {
  address: {
    fullName: "Casey Morgan",
    line1: "8 Oak Avenue",
    city: "Austin",
    state: "TX",
    postalCode: "78701",
    country: "US",
  },
  email: "casey.morgan@example.com",
  shippingMethod: "standard",
};

const orderStub: CheckoutResponse = {
  id: "10000000-0000-4000-8000-000000000001",
  orderNumber: "SM-100245",
  status: "pending",
  paymentStatus: "paid",
  currency: "USD",
  shippingMethod: "standard",
  subtotalCents: 7_900,
  shippingCents: 500,
  taxCents: 573,
  discountCents: 0,
  totalCents: 8_973,
  items: [],
  createdAt: "2026-12-09T00:00:00.000Z",
};

describe("checkout api", () => {
  // asserts placeOrder puts the key in the header and keeps it out of the body
  it("sends the idempotency key as a header", async () => {
    const send = vi.spyOn(apiClient, "post").mockResolvedValue({ data: orderStub });

    await placeOrder(checkoutInputStub, "test-key-123");

    expect(send).toHaveBeenCalledWith(
      "/store/checkout",
      checkoutInputStub, // sent flat: the backend validates req.body directly
      expect.objectContaining({ headers: { "Idempotency-Key": "test-key-123" } }),
    );
  });

  it("resolves to the response data", async () => {
    vi.spyOn(apiClient, "post").mockResolvedValue({ data: orderStub });

    const result = await placeOrder(checkoutInputStub, "test-key-123");

    expect(result).toEqual(orderStub);
  });
});
