import { describe, expect, it } from "vitest";
import { addCartItem, getCart } from "../src/features/cart/api";
import { getProduct } from "../src/features/catalog/api";
import { placeOrder } from "../src/features/checkout/api";
import type { CheckoutInput } from "../src/features/checkout/types";
import { fixturePlacedOrders } from "../src/lib/fixtures/checkout";

const input: CheckoutInput = {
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

describe("fixture checkout", () => {
  it("rejects an empty cart without creating an order", async () => {
    await expect(placeOrder(input, "empty-cart")).rejects.toMatchObject({ status: 422 });
    expect(fixturePlacedOrders()).toHaveLength(0);
  });

  it("creates one order, clears the cart, and replays the original snapshot", async () => {
    const product = await getProduct("waypoint-daypack");
    const variant = product.variants.find((item) => item.isDefault);
    if (!variant) throw new Error("Expected a default Waypoint Daypack variant");

    await addCartItem({ variantId: variant.id, quantity: 1 });

    const reorderedInput: CheckoutInput = {
      shippingMethod: input.shippingMethod,
      email: input.email,
      address: {
        country: input.address.country,
        postalCode: input.address.postalCode,
        state: input.address.state,
        city: input.address.city,
        line1: input.address.line1,
        fullName: input.address.fullName,
      },
    };

    const [first, replay] = await Promise.all([
      placeOrder(input, "same-checkout"),
      placeOrder(reorderedInput, "same-checkout"),
    ]);

    expect(first).toEqual(replay);
    expect(first).toMatchObject({
      status: "pending",
      paymentStatus: "paid",
      subtotalCents: 7_900,
      shippingCents: 500,
      totalCents: 8_400,
    });
    expect(fixturePlacedOrders()).toHaveLength(1);
    expect((await getCart()).items).toEqual([]);

    await expect(placeOrder({ ...input, shippingMethod: "express" }, "same-checkout"))
      .rejects.toMatchObject({ status: 409 });
    expect(fixturePlacedOrders()).toHaveLength(1);
  });
});