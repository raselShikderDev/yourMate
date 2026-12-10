import { apiClient } from "../../lib/api/client";

export type SalesReport = {
  days: number;
  orders: number;
  revenueCents: number;
  averageOrderCents: number;
  topProducts: { sku: string; name: string; units: number; revenueCents: number }[];
  lowStock: { sku: string; name: string; onHand: number }[];
};

export async function getSalesReport(days = 30): Promise<SalesReport> {
  return apiClient.get("/admin/sales", { params: { days } }).then((res) => res.data);
}

export type StoreSettings = {
  storeName: string;
  taxRateBps: number;
  shippingStandardCents: number;
  shippingExpressCents: number;
};

export async function getSettings(): Promise<StoreSettings> {
  return apiClient.get("/admin/settings").then((res) => res.data);
}

export type UpdateSettingsInput = Partial<{
  storeName: string;
  taxRateBps: number;
  shippingStandardCents: number;
  shippingExpressCents: number;
}>;

export async function updateSettings(input: UpdateSettingsInput): Promise<StoreSettings> {
  return apiClient.patch("/admin/settings", input).then((res) => res.data);
}
