import { afterEach, describe, expect, it } from "vitest";
import { getStaffOrder, listStaffOrders, transitionStaffOrder } from "../src/features/admin/api";
import { login, logout, register } from "../src/features/auth/api";
import { addCartItem } from "../src/features/cart/api";
import { getProduct } from "../src/features/catalog/api";
import { placeOrder } from "../src/features/checkout/api";
import type { CheckoutInput } from "../src/features/checkout/types";
import { cancelCustomerOrder, getCustomerOrder, listCustomerOrders } from "../src/features/orders/api";
import { loadOrders } from "../src/features/orders/slice";
import { demoCustomer, demoStaff } from "../src/lib/fixtures/auth";
import { ORDER_STATUSES } from "../src/lib/order-state";
import { makeStore } from "../src/store";

const password = "fixture-only-passphrase";

const checkoutInput: CheckoutInput = {
  address: {
    fullName: "Maya Chen",
    line1: "214 Cedar Street",
    city: "Austin",
    state: "TX",
    postalCode: "78701",
    country: "US",
  },
  shippingMethod: "standard",
};

afterEach(async () => {
  await logout();
});

describe("order fixtures", () => {
  it("covers every status and supports staff search and status filters", async () => {
    await login({ email: demoStaff.email, password });
    const page = await listStaffOrders();
    expect(new Set(page.items.map((item) => item.status))).toEqual(new Set(ORDER_STATUSES));

    const matches = await listStaffOrders({ status: "shipped", q: "CASEY.MORGAN" });
    expect(matches).toMatchObject({ total: 1, page: 1, pageSize: 20 });
    const number = matches.items[0]?.orderNumber;
    if (!number) throw new Error("Expected the shipped guest order");
    expect((await getStaffOrder(number)).guestEmail).toBe("casey.morgan@example.com");
    await expect(listCustomerOrders()).rejects.toMatchObject({ status: 403 });
  });

  it("scopes customer reads, paginates, and redacts staff-only fields", async () => {
    await login({ email: demoCustomer.email, password });
    const page = await listCustomerOrders({ page: 1, pageSize: 2 });
    expect(page.items).toHaveLength(2);
    expect(page.total).toBeGreaterThan(2);
    const number = page.items[0]?.orderNumber;
    if (!number) throw new Error("Expected a customer order");
    const detail = await getCustomerOrder(number);
    expect(detail).not.toHaveProperty("guestEmail");
    expect(detail.statusHistory.every((event) => event.reason === null)).toBe(true);

    await expect(listStaffOrders()).rejects.toMatchObject({ status: 403 });
    await register({ email: "another-shopper@example.com", firstName: "Riley", lastName: "Vega", password });
    await expect(getCustomerOrder(number)).rejects.toMatchObject({ status: 404 });
    await expect(cancelCustomerOrder(number)).rejects.toMatchObject({ status: 404 });
  });

  it("shares checkout orders with staff, enforces transitions, and preserves replay snapshots", async () => {
    await login({ email: demoCustomer.email, password });
    const product = await getProduct("waypoint-daypack");
    const variant = product.variants.find((item) => item.isDefault);
    if (!variant) throw new Error("Expected a default fixture variant");
    await addCartItem({ variantId: variant.id, quantity: 1 });

    const key = "order-fixture-cancel";
    const placed = await placeOrder(checkoutInput, key);
    expect((await getCustomerOrder(placed.orderNumber)).status).toBe("pending");

    await login({ email: demoStaff.email, password });
    const matches = await listStaffOrders({ status: "pending", q: placed.orderNumber });
    expect(matches.total).toBe(1);
    await expect(transitionStaffOrder(placed.orderNumber, { to: "shipped", reason: "Skip picking" }))
      .rejects.toMatchObject({ status: 409 });
    const confirmed = await transitionStaffOrder(placed.orderNumber, {
      to: "confirmed",
      reason: "Order verified",
    });
    expect(confirmed.statusHistory.at(-1)).toMatchObject({ toStatus: "confirmed", reason: "Order verified" });

    await login({ email: demoCustomer.email, password });
    const cancelled = await cancelCustomerOrder(placed.orderNumber);
    expect(cancelled).toMatchObject({ status: "cancelled", paymentStatus: "paid" });
    expect(cancelled.statusHistory.at(-1)).toMatchObject({ fromStatus: "confirmed", reason: null });
    await expect(cancelCustomerOrder(placed.orderNumber)).rejects.toMatchObject({ status: 409 });
    await expect(placeOrder(checkoutInput, key)).resolves.toEqual(placed);
  });

  it("registers all six reducers and keeps Redux results in the store that fetched them", async () => {
    await login({ email: demoCustomer.email, password });
    const first = makeStore();
    const second = makeStore();
    expect(Object.keys(first.getState()).sort()).toEqual([
      "adminOrders", "auth", "cart", "catalog", "checkout", "orders",
    ]);
    await first.dispatch(loadOrders({ pageSize: 1 })).unwrap();
    expect(first.getState().orders.list.data?.items).toHaveLength(1);
    expect(second.getState().orders.list.data).toBeNull();
  });
});