import { apiClient } from "../../lib/api/client";
import type { CouponActivityDto, CouponDto, CouponScope, CreateCouponInput, UpdateCouponInput } from "./types";

export async function listCoupons(
  scope: CouponScope = "available",
): Promise<{ items: CouponDto[] }> {
  return apiClient
    .get("/admin/coupons", { params: { scope } })
    .then((res) => res.data);
}

export async function createCoupon(input: CreateCouponInput): Promise<CouponDto> {
  return apiClient.post("/admin/coupons", input).then((res) => res.data);
}

export async function updateCoupon(
  id: string,
  input: UpdateCouponInput,
): Promise<CouponDto> {
  return apiClient.patch(`/admin/coupons/${id}`, input).then((res) => res.data);
}

export async function deleteCoupon(id: string): Promise<{ deleted: true }> {
  return apiClient.delete(`/admin/coupons/${id}`).then((res) => res.data);
}

export async function listCouponActivity(
  id: string,
): Promise<{ items: CouponActivityDto[] }> {
  return apiClient.get(`/admin/coupons/${id}/activity`).then((res) => res.data);
}
