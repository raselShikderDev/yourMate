import { describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api/client";
import {
  cancelCustomerOrder,
  getCustomerOrder,
  listCustomerOrders,
} from "@/features/orders/api";
import type { OrderDetailDto, OrderPageDto } from "@/features/orders/types";

const orderPageStub: OrderPageDto = {
  items: [
    {
      id: "10000000-0000-4000-8000-000000000001",
      orderNumber: "SM-100245",
      status: "pending",
      paymentStatus: "paid",
      currency: "USD",
      shippingMethod: "standard",
      subtotalCents: 7_900,
      shippingCents: 500,
      totalCents: 8_400,
      createdAt: "2026-12-09T00:00:00.000Z",
      updatedAt: "2026-12-09T00:00:00.000Z",
    },
  ],
  total: 1,
  page: 1,
  pageSize: 20,
};

const orderDetailStub: OrderDetailDto = {
  ...orderPageStub.items[0]!,
  address: {
    fullName: "Casey Morgan",
    line1: "8 Oak Avenue",
    line2: null,
    city: "Austin",
    state: "TX",
    postalCode: "78701",
    country: "US",
    phone: null,
  },
  items: [],
  statusHistory: [],
  statusLogs: [],
};

describe("orders api", () => {
  it("returns the response data for listCustomerOrders, not the axios response", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: orderPageStub });

    const result = await listCustomerOrders();

    expect(result).toEqual(orderPageStub); // would currently be the whole axios response
    expect(result.items).toBeDefined();
  });

  it("returns the response data for getCustomerOrder", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: orderDetailStub });

    const result = await getCustomerOrder("SM-100245");

    expect(get).toHaveBeenCalledWith("/account/orders/SM-100245");
    expect(result).toEqual(orderDetailStub);
  });

  it("returns the response data for cancelCustomerOrder", async () => {
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({ data: orderDetailStub });

    const result = await cancelCustomerOrder("SM-100245");

    expect(post).toHaveBeenCalledWith("/account/orders/SM-100245/cancel");
    expect(result).toEqual(orderDetailStub);
  });
});
