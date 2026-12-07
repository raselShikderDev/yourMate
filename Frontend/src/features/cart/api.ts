import { apiClient } from "../../lib/api/client";
import type { AddCartItemInput, CartDto, UpdateCartItemInput } from "./types";

export async function getCart(): Promise<CartDto> {
  return apiClient.get('/store/cart').then((res) => res.data);
}

export async function addCartItem(input: AddCartItemInput): Promise<CartDto> {
  return apiClient.post('/store/cart/items', input).then((res) => res.data);
}

export async function updateCartItem(variantId: string, input: UpdateCartItemInput): Promise<CartDto> {
  return apiClient.patch(`/store/cart/items/${variantId}`, input).then((res) => res.data);
}

export async function removeCartItem(variantId: string): Promise<CartDto> {
  return apiClient.delete(`/store/cart/items/${variantId}`).then((res) => res.data);
}