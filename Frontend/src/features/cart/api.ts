import { fixtureReadCart, fixtureWriteCart } from "../../lib/fixtures/cart";
import { fixtureDelay } from "../../lib/fixtures/runtime";
import type { AddCartItemInput, CartDto, UpdateCartItemInput } from "./types";

export async function getCart(): Promise<CartDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(220);
  return fixtureReadCart();
}

export async function addCartItem(input: AddCartItemInput): Promise<CartDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay();
  return fixtureWriteCart("add", input.variantId, input.quantity);
}

export async function updateCartItem(variantId: string, input: UpdateCartItemInput): Promise<CartDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay();
  return fixtureWriteCart("update", variantId, input.quantity);
}

export async function removeCartItem(variantId: string): Promise<CartDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay();
  return fixtureWriteCart("remove", variantId);
}