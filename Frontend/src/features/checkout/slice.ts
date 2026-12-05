import { createSlice } from "@reduxjs/toolkit";
import {
  beginRequest,
  createApiThunk,
  failRequest,
  finishRequest,
  requestState,
  toApiProblem,
} from "../../lib/api/async-state";
import { clearCartState } from "../cart/slice";
import { placeOrder } from "./api";
import type { CheckoutInput, CheckoutResponse } from "./types";

// Keep the address and email off the lifecycle action payload and state.
type SubmitOrder = () => Promise<CheckoutResponse>;

const submit = createApiThunk<CheckoutResponse, SubmitOrder>(
  "checkout/submit",
  async (run, { dispatch, rejectWithValue }) => {
    try {
      const order = await run();
      dispatch(clearCartState());
      return order;
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export function submitCheckout(input: CheckoutInput, idempotencyKey: string) {
  const body = structuredClone(input);
  return submit(() => placeOrder(body, idempotencyKey));
}

const checkoutSlice = createSlice({
  name: "checkout",
  initialState: requestState<CheckoutResponse | null>(null),
  reducers: {
    clearCheckout: () => requestState<CheckoutResponse | null>(null),
  },
  extraReducers: (builder) => {
    builder
      .addCase(submit.pending, (state, action) => {
        beginRequest(state, action.meta.requestId);
      })
      .addCase(submit.fulfilled, (state, action) => {
        finishRequest<CheckoutResponse | null>(state, action.meta.requestId, action.payload);
      })
      .addCase(submit.rejected, (state, action) => {
        failRequest(state, action.meta.requestId, action.payload, action.meta.aborted);
      });
  },
});

export const { clearCheckout } = checkoutSlice.actions;
export default checkoutSlice.reducer;