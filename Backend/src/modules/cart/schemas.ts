import { z } from "zod";

const quantity = z.number().int().min(1).max(10);

export const addCartItemSchema = z.object({
  variantId: z.string().uuid(),
  quantity,
}).strict();

export const updateCartItemSchema = z.object({
  quantity,
}).strict();

export const cartItemParamsSchema = z.object({
  variantId: z.string().uuid(),
}).strict();

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type CartItemParams = z.infer<typeof cartItemParamsSchema>;