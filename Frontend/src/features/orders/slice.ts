import { createSlice } from "@reduxjs/toolkit";
import {
  beginRequest,
  createApiThunk,
  failRequest,
  finishRequest,
  requestState,
  toApiProblem,
} from "../../lib/api/async-state";
import { signOut } from "../auth/slice";
import * as api from "./api";
import type {
  CustomerOrderQuery,
  OrderDetailDto,
  OrderPageDto,
} from "./types";

export const loadOrders = createApiThunk<OrderPageDto, CustomerOrderQuery>(
  "orders/load",
  async (query, { rejectWithValue }) => {
    try {
      return await api.listCustomerOrders(query);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export const loadOrder = createApiThunk<OrderDetailDto, string>(
  "orders/detail",
  async (orderNumber, { rejectWithValue }) => {
    try {
      return await api.getCustomerOrder(orderNumber);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export const cancelOrder = createApiThunk<OrderDetailDto, string>(
  "orders/cancel",
  async (orderNumber, { rejectWithValue }) => {
    try {
      return await api.cancelCustomerOrder(orderNumber);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

const initialState = () => ({
  list: requestState<OrderPageDto | null>(null),
  detail: requestState<OrderDetailDto | null>(null),
  mutation: requestState<null>(null),
});

// The auth slice's signIn function returns an action, not a thunk creator.
// Match the authenticate thunk's fulfilled action by its declared type.
const authenticationSucceeded = "auth/authenticate/fulfilled";

const ordersSlice = createSlice({
  name: "orders",
  initialState: initialState(),
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loadOrders.pending, (state, { meta }) =>
        beginRequest(state.list, meta.requestId),
      )
      .addCase(loadOrders.fulfilled, (state, { meta, payload }) => {
        finishRequest<OrderPageDto | null>(
          state.list,
          meta.requestId,
          payload,
        );
      })
      .addCase(loadOrders.rejected, (state, { meta, payload }) => {
        failRequest(state.list, meta.requestId, payload, meta.aborted);
      })
      .addCase(loadOrder.pending, (state, { meta }) => {
        if (state.detail.data?.orderNumber !== meta.arg) {
          state.detail.data = null;
        }
        beginRequest(state.detail, meta.requestId);
      })
      .addCase(loadOrder.fulfilled, (state, { meta, payload }) => {
        finishRequest<OrderDetailDto | null>(
          state.detail,
          meta.requestId,
          payload,
        );
      })
      .addCase(loadOrder.rejected, (state, { meta, payload }) => {
        failRequest(state.detail, meta.requestId, payload, meta.aborted);
      })
      .addCase(cancelOrder.pending, (state, { meta }) =>
        beginRequest(state.mutation, meta.requestId),
      )
      .addCase(cancelOrder.fulfilled, (state, { meta, payload }) => {
        if (state.mutation.requestId !== meta.requestId) return;

        finishRequest(state.mutation, meta.requestId, null);
        if (
          state.detail.data?.orderNumber === payload.orderNumber &&
          !state.detail.requestId
        ) {
          state.detail.data = payload;
        }
        state.list = requestState<OrderPageDto | null>(null);
      })
      .addCase(cancelOrder.rejected, (state, { meta, payload }) => {
        failRequest(state.mutation, meta.requestId, payload, meta.aborted);
      })
      .addCase(signOut.fulfilled, initialState)
      .addCase(authenticationSucceeded, initialState);
  },
});

export default ordersSlice.reducer;