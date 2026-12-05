import type { OrderStatusValue } from "../../lib/order-state";
import type { OrderDetailDto, OrderPageDto } from "../orders/types";

export type StaffOrderQuery = {
  page?: number;
  status?: OrderStatusValue;
  q?: string;
};

export type OrderTransitionInput = {
  to: OrderStatusValue;
  reason: string;
};

export type StaffOrderDetailDto = OrderDetailDto & {
  guestEmail: string | null;
};

export type StaffOrderPageDto = OrderPageDto;