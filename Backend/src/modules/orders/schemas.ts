import { z } from "zod";
import { ORDER_STATUSES } from "../../orders/order-state.js";

const page = z.coerce.number().int().min(1).max(1_000_000).default(1);

export const customerOrderQuerySchema = z.object({
  page,
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
}).strict();

export const staffOrderQuerySchema = z.object({
  page,
  status: z.enum(ORDER_STATUSES).optional(),
  q: z.string().trim().max(120).optional(),
}).strict();

export const orderParamsSchema = z.object({
  orderNumber: z.string().max(32).regex(/^SM-[0-9]+$/),
}).strict();

export const orderTransitionSchema = z.object({
  to: z.enum(ORDER_STATUSES),
  reason: z.string().trim().min(1).max(500),
}).strict();

export type CustomerOrderQuery = z.infer<typeof customerOrderQuerySchema>;
export type StaffOrderQuery = z.infer<typeof staffOrderQuerySchema>;
export type OrderParams = z.infer<typeof orderParamsSchema>;
export type OrderTransitionInput = z.infer<typeof orderTransitionSchema>;