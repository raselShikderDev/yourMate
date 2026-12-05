import { fixtureCancelCustomerOrder, fixtureCustomerOrder, fixtureCustomerOrders } from "../../lib/fixtures/orders";
import { fixtureDelay } from "../../lib/fixtures/runtime";
import type { CustomerOrderQuery, OrderDetailDto, OrderPageDto } from "./types";

export async function listCustomerOrders(query: CustomerOrderQuery = {}): Promise<OrderPageDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(280);
  return fixtureCustomerOrders(query);
}

export async function getCustomerOrder(orderNumber: string): Promise<OrderDetailDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(240);
  return fixtureCustomerOrder(orderNumber);
}

export async function cancelCustomerOrder(orderNumber: string): Promise<OrderDetailDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(340);
  return fixtureCancelCustomerOrder(orderNumber);
}