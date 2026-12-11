import { apiClient } from "../../lib/api/client";
import type { OrderTransitionInput, StaffOrderDetailDto, StaffOrderPageDto, StaffOrderQuery } from "./types";

// The order desk is the STAFF-tier surface, mounted under /admin/staff.
const base = "/admin/staff/orders";

export async function listStaffOrders(query: StaffOrderQuery = {}): Promise<StaffOrderPageDto> {
  return apiClient.get(base, { params: query }).then((res) => res.data);
}

export async function getStaffOrder(orderNumber: string): Promise<StaffOrderDetailDto> {
  return apiClient.get(`${base}/${orderNumber}`).then((res) => res.data);
}

export async function transitionStaffOrder(
  orderNumber: string,
  input: OrderTransitionInput,
): Promise<StaffOrderDetailDto> {
  return apiClient.post(`${base}/${orderNumber}/transition`, input).then((res) => res.data);
}