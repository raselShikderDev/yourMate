import { apiClient } from "../../lib/api/client";
import type { CustomerOrderQuery, OrderDetailDto, OrderPageDto } from "./types";

export async function listCustomerOrders(query: CustomerOrderQuery = {}): Promise<OrderPageDto> {
  return apiClient.get('/account/orders', { params: query }).then((res) => res.data);
}

export async function getCustomerOrder(orderNumber: string): Promise<OrderDetailDto> {
  return apiClient.get(`/account/orders/${orderNumber}`).then((res) => res.data);
}

export async function cancelCustomerOrder(orderNumber: string): Promise<OrderDetailDto> {
  return apiClient.post(`/account/orders/${orderNumber}/cancel`).then((res) => res.data);
}
