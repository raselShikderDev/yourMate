import { apiClient } from "../../lib/api/client";
import type { CheckoutInput, CheckoutResponse } from "./types";

export async function placeOrder(
  input: CheckoutInput,
  idempotencyKey: string,
): Promise<CheckoutResponse> {
  return apiClient
    .post("/store/checkout", { input }, { headers: { "Idempotency-Key": idempotencyKey } })
    .then((res) => res.data);
}