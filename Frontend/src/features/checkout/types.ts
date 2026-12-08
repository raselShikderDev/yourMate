export type ShippingMethod = "standard" | "express";

export type CheckoutAddress = {
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone?: string;
};

export type CheckoutInput = {
  address: CheckoutAddress;
  shippingMethod: ShippingMethod;
  email?: string;
  couponCode?: string;
};

export type CheckoutOrderItem = {
  variantId: string;
  productName: string;
  sku: string;
  unitPriceCents: number;
  quantity: number;
  totalCents: number;
};

export type CheckoutResponse = {
  id: string;
  orderNumber: string;
  status: "pending";
  paymentStatus: "paid" | "failed" | "pending";
  currency: "USD";
  shippingMethod: ShippingMethod;
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  discountCents: number;
  totalCents: number;
  items: CheckoutOrderItem[];
  createdAt: string;
};