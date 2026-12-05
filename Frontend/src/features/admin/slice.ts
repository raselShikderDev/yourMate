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
  OrderTransitionInput,
  StaffOrderDetailDto,
  StaffOrderPageDto,
  StaffOrderQuery,
} from "./types";

export const loadStaffOrders = createApiThunk<
  StaffOrderPageDto,
  StaffOrderQuery
>(
  "adminOrders/load",
  async (query, { rejectWithValue }) => {
    try {
      return await api.listStaffOrders(query);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export const loadStaffOrder = createApiThunk<StaffOrderDetailDto, string>(
  "adminOrders/detail",
  async (orderNumber, { rejectWithValue }) => {
    try {
      return await api.getStaffOrder(orderNumber);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

type TransitionOrderArgs = OrderTransitionInput & { orderNumber: string };

export const transitionOrder = createApiThunk<
  StaffOrderDetailDto,
  TransitionOrderArgs
>(
  "adminOrders/transition",
  async ({ orderNumber, to, reason }, { rejectWithValue }) => {
    try {
      return await api.transitionStaffOrder(orderNumber, { to, reason });
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

const initialState = () => ({
  list: requestState<StaffOrderPageDto | null>(null),
  detail: requestState<StaffOrderDetailDto | null>(null),
  mutation: requestState<null>(null),
});

const authenticationSucceeded = "auth/authenticate/fulfilled";

const adminOrdersSlice = createSlice({
  name: "adminOrders",
  initialState: initialState(),
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loadStaffOrders.pending, (state, { meta }) =>
        beginRequest(state.list, meta.requestId),
      )
      .addCase(loadStaffOrders.fulfilled, (state, { meta, payload }) => {
        finishRequest<StaffOrderPageDto | null>(
          state.list,
          meta.requestId,
          payload,
        );
      })
      .addCase(loadStaffOrders.rejected, (state, { meta, payload }) => {
        failRequest(state.list, meta.requestId, payload, meta.aborted);
      })
      .addCase(loadStaffOrder.pending, (state, { meta }) => {
        if (state.detail.data?.orderNumber !== meta.arg) {
          state.detail.data = null;
        }
        beginRequest(state.detail, meta.requestId);
      })
      .addCase(loadStaffOrder.fulfilled, (state, { meta, payload }) => {
        finishRequest<StaffOrderDetailDto | null>(
          state.detail,
          meta.requestId,
          payload,
        );
      })
      .addCase(loadStaffOrder.rejected, (state, { meta, payload }) => {
        failRequest(state.detail, meta.requestId, payload, meta.aborted);
      })
      .addCase(transitionOrder.pending, (state, { meta }) =>
        beginRequest(state.mutation, meta.requestId),
      )
      .addCase(transitionOrder.fulfilled, (state, { meta, payload }) => {
        if (state.mutation.requestId !== meta.requestId) return;

        finishRequest(state.mutation, meta.requestId, null);
        if (
          state.detail.data?.orderNumber === payload.orderNumber &&
          !state.detail.requestId
        ) {
          state.detail.data = payload;
        }
        state.list = requestState<StaffOrderPageDto | null>(null);
      })
      .addCase(transitionOrder.rejected, (state, { meta, payload }) => {
        failRequest(state.mutation, meta.requestId, payload, meta.aborted);
      })
      .addCase(signOut.fulfilled, initialState)
      .addCase(authenticationSucceeded, initialState);
  },
});

export default adminOrdersSlice.reducer;