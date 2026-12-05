import { fixtureStaffOrder, fixtureStaffOrders, fixtureTransitionStaffOrder } from "../../lib/fixtures/orders";
import { fixtureDelay } from "../../lib/fixtures/runtime";
import type { OrderTransitionInput, StaffOrderDetailDto, StaffOrderPageDto, StaffOrderQuery } from "./types";

export async function listStaffOrders(query: StaffOrderQuery = {}): Promise<StaffOrderPageDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(280);
  return fixtureStaffOrders(query);
}

export async function getStaffOrder(orderNumber: string): Promise<StaffOrderDetailDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(240);
  return fixtureStaffOrder(orderNumber);
}

export async function transitionStaffOrder(
  orderNumber: string,
  input: OrderTransitionInput,
): Promise<StaffOrderDetailDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(340);
  return fixtureTransitionStaffOrder(orderNumber, input);
}