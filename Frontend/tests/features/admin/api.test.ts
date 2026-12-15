import { describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api/client";
import {
  getStaffOrder,
  listStaffOrders,
  transitionStaffOrder,
} from "@/features/admin/api";
import type {
  StaffOrderDetailDto,
  StaffOrderPageDto,
} from "@/features/admin/types";
import type { OrderPageDto } from "@/features/orders/types";

const staffPageStub: StaffOrderPageDto = {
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
} satisfies OrderPageDto;

const staffDetailStub: StaffOrderDetailDto = {
  ...staffPageStub.items[0]!,
  guestEmail: "casey.morgan@example.com",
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

describe("admin api", () => {
  it("lists staff orders from the API, not fixtures", async () => {
    const send = vi.spyOn(apiClient, "get").mockResolvedValue({ data: staffPageStub });

    const result = await listStaffOrders({ status: "pending", page: 1 });

    expect(send).toHaveBeenCalledWith(
      "/admin/staff/orders",
      expect.objectContaining({ params: { status: "pending", page: 1 } }),
    );
    expect(result).toEqual(staffPageStub);
  });

  it("gets a single staff order from the API", async () => {
    const send = vi.spyOn(apiClient, "get").mockResolvedValue({ data: staffDetailStub });

    const result = await getStaffOrder("SM-100245");

    expect(send).toHaveBeenCalledWith("/admin/staff/orders/SM-100245");
    expect(result).toEqual(staffDetailStub);
  });

  it("posts a transition to the staff endpoint", async () => {
    const send = vi.spyOn(apiClient, "post").mockResolvedValue({ data: staffDetailStub });

    const result = await transitionStaffOrder("SM-1", { to: "confirmed", reason: "ok" });

    expect(send).toHaveBeenCalledWith("/admin/staff/orders/SM-1/transition", { to: "confirmed", reason: "ok" });
    expect(result).toEqual(staffDetailStub);
  });
});
