import { z } from "zod";

export const reportQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
}).strict();

export const updateSettingsSchema = z.object({
  storeName: z.string().trim().min(1).max(120).optional(),
  // Tax in basis points, e.g. 725 = 7.25%.
  taxRateBps: z.number().int().min(0).max(10_000).optional(),
  shippingStandardCents: z.number().int().min(0).max(1_000_000).optional(),
  shippingExpressCents: z.number().int().min(0).max(1_000_000).optional(),
}).strict();

export type ReportQuery = z.infer<typeof reportQuerySchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
