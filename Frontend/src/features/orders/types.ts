import type { CheckoutAddress, CheckoutOrderItem, ShippingMethod } from "../checkout/types";
import type { OrderStatusValue } from "../../lib/order-state";

export type PaymentStatusValue = "pending" | "paid" | "failed" | "refunded";

export type OrderSummaryDto = {
  id: string;
  orderNumber: string;
  status: OrderStatusValue;
  paymentStatus: PaymentStatusValue | null;
  currency: "USD";
  shippingMethod: ShippingMethod;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  updatedAt: string;
};

export type OrderAddressDto = Omit<CheckoutAddress, "line2" | "phone"> & {
  line2: string | null;
  phone: string | null;
};

export type OrderItemDto = Omit<CheckoutOrderItem, "variantId"> & {
  variantId: string | null;
};

export type OrderHistoryDto = {
  id: string;
  fromStatus: OrderStatusValue | null;
  toStatus: OrderStatusValue;
  reason: string | null;
  createdAt: string;
};

export type OrderStatusLogUserDto = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};

export type OrderStatusLogDto = {
  id: string;
  date: string;
  time: string;
  action: string;
  note: string;
  status: string;
  total: number | null;
  paymentStatus: string | null;
  createdAt: string;
  user: OrderStatusLogUserDto;
};

export type OrderDetailDto = OrderSummaryDto & {
  address: OrderAddressDto;
  items: OrderItemDto[];
  statusHistory: OrderHistoryDto[];
  statusLogs: OrderStatusLogDto[];
};

export type OrderPageDto = {
  items: OrderSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
};

export type CustomerOrderQuery = {
  page?: number;
  pageSize?: number;
};