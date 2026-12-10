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
import type { CouponDto, CreateCouponInput, UpdateCouponInput } from "./types";

export const loadCoupons = createApiThunk<CouponDto[]>(
  "coupons/load",
  async (_, { rejectWithValue }) => {
    try {
      return (await api.listCoupons()).items;
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export const addCoupon = createApiThunk<CouponDto, CreateCouponInput>(
  "coupons/add",
  async (input, { rejectWithValue }) => {
    try {
      return await api.createCoupon(input);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

type EditCouponArgs = UpdateCouponInput & { id: string };

export const editCoupon = createApiThunk<CouponDto, EditCouponArgs>(
  "coupons/edit",
  async ({ id, ...input }, { rejectWithValue }) => {
    try {
      return await api.updateCoupon(id, input);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export const removeCoupon = createApiThunk<string, string>(
  "coupons/remove",
  async (id, { rejectWithValue }) => {
    try {
      await api.deleteCoupon(id);
      return id;
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

const initialState = () => ({
  list: requestState<CouponDto[] | null>(null),
  mutation: requestState<null>(null),
});

/** Any successful write invalidates the cached list so it reloads fresh. */
function invalidateList(state: { list: ReturnType<typeof requestState<CouponDto[] | null>> }) {
  state.list = requestState<CouponDto[] | null>(null);
}

const authenticationSucceeded = "auth/authenticate/fulfilled";

const couponsSlice = createSlice({
  name: "coupons",
  initialState: initialState(),
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loadCoupons.pending, (state, { meta }) =>
        beginRequest(state.list, meta.requestId),
      )
      .addCase(loadCoupons.fulfilled, (state, { meta, payload }) => {
        finishRequest<CouponDto[] | null>(state.list, meta.requestId, payload);
      })
      .addCase(loadCoupons.rejected, (state, { meta, payload }) => {
        failRequest(state.list, meta.requestId, payload, meta.aborted);
      })
      .addCase(addCoupon.pending, (state, { meta }) =>
        beginRequest(state.mutation, meta.requestId),
      )
      .addCase(addCoupon.fulfilled, (state, { meta, payload }) => {
        if (state.mutation.requestId !== meta.requestId) return;
        finishRequest(state.mutation, meta.requestId, null);
        // Prepend the new coupon so the list is current even before a reload.
        if (state.list.data) {
          state.list.data = [payload, ...state.list.data];
        } else {
          invalidateList(state);
        }
      })
      .addCase(addCoupon.rejected, (state, { meta, payload }) => {
        failRequest(state.mutation, meta.requestId, payload, meta.aborted);
      })
      .addCase(editCoupon.pending, (state, { meta }) =>
        beginRequest(state.mutation, meta.requestId),
      )
      .addCase(editCoupon.fulfilled, (state, { meta, payload }) => {
        if (state.mutation.requestId !== meta.requestId) return;
        finishRequest(state.mutation, meta.requestId, null);
        if (state.list.data) {
          state.list.data = state.list.data.map((coupon) =>
            coupon.id === payload.id ? payload : coupon,
          );
        }
      })
      .addCase(editCoupon.rejected, (state, { meta, payload }) => {
        failRequest(state.mutation, meta.requestId, payload, meta.aborted);
      })
      .addCase(removeCoupon.pending, (state, { meta }) =>
        beginRequest(state.mutation, meta.requestId),
      )
      .addCase(removeCoupon.fulfilled, (state, { meta, payload }) => {
        if (state.mutation.requestId !== meta.requestId) return;
        finishRequest(state.mutation, meta.requestId, null);
        if (state.list.data) {
          state.list.data = state.list.data.filter((coupon) => coupon.id !== payload);
        }
      })
      .addCase(removeCoupon.rejected, (state, { meta, payload }) => {
        failRequest(state.mutation, meta.requestId, payload, meta.aborted);
      })
      .addCase(signOut.fulfilled, initialState)
      .addCase(authenticationSucceeded, initialState);
  },
});

export default couponsSlice.reducer;
