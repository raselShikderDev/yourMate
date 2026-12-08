import { apiClient } from "../../lib/api/client";
import type { OrderTransitionInput, StaffOrderDetailDto, StaffOrderPageDto, StaffOrderQuery } from "./types";

export async function listStaffOrders(query: StaffOrderQuery = {}): Promise<StaffOrderPageDto> {
  return apiClient.get('/admin/orders', { params: query }).then((res) => res.data);
}

export async function getStaffOrder(orderNumber: string): Promise<StaffOrderDetailDto> {
  return apiClient.get(`/admin/orders/${orderNumber}`).then((res) => res.data);
}

export async function transitionStaffOrder(
  orderNumber: string,
  input: OrderTransitionInput,
): Promise<StaffOrderDetailDto> {
  return apiClient.post(`/admin/orders/${orderNumber}/transition`, input).then((res) => res.data);
}