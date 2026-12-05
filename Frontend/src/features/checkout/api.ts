import { fixtureCheckout } from "../../lib/fixtures/checkout";
import { fixtureDelay } from "../../lib/fixtures/runtime";
import type { CheckoutInput, CheckoutResponse } from "./types";

export async function placeOrder(
  input: CheckoutInput,
  idempotencyKey: string,
): Promise<CheckoutResponse> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(340);
  return fixtureCheckout(input, idempotencyKey);
}