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
import type { CouponActivityDto, CouponDto, CouponScope, CreateCouponInput, UpdateCouponInput } from "./types";
export const loadCoupons = createApiThunk<CouponDto[], CouponScope | undefined>(
  "coupons/load",
  async (scope = "available", { rejectWithValue }) => {
    try {
      return (await api.listCoupons(scope)).items;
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

export const loadCouponActivity = createApiThunk<
  { id: string; items: CouponActivityDto[] },
  string
>("coupons/activity", async (id, { rejectWithValue }) => {
  try {
    const { items } = await api.listCouponActivity(id);
    return { id, items };
  } catch (error) {
    return rejectWithValue(toApiProblem(error));
  }
});

type CouponListState = ReturnType<typeof requestState<CouponDto[] | null>>;

const initialState = () => ({
  available: requestState<CouponDto[] | null>(null),
  deleted: requestState<CouponDto[] | null>(null),
  mutation: requestState<null>(null),
  activity: {} as Record<string, ReturnType<typeof requestState<CouponActivityDto[] | null>>>,
});

type State = ReturnType<typeof initialState>;

function listFor(state: State, scope: CouponScope): CouponListState {
  return state[scope];
}

/** Any successful write invalidates both caches so they reload fresh. */
function invalidateLists(state: State) {
  state.available = requestState<CouponDto[] | null>(null);
  state.deleted = requestState<CouponDto[] | null>(null);
}

const authenticationSucceeded = "auth/authenticate/fulfilled";

const couponsSlice = createSlice({
  name: "coupons",
  initialState: initialState(),
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loadCoupons.pending, (state, { meta }) => {
        const scope = meta.arg ?? "available";
        beginRequest(listFor(state, scope), meta.requestId);
      })
      .addCase(loadCoupons.fulfilled, (state, { meta, payload }) => {
        const scope = meta.arg ?? "available";
        finishRequest<CouponDto[] | null>(listFor(state, scope), meta.requestId, payload);
      })
      .addCase(loadCoupons.rejected, (state, { meta, payload }) => {
        const scope = meta.arg ?? "available";
        failRequest(listFor(state, scope), meta.requestId, payload, meta.aborted);
      })
      .addCase(addCoupon.pending, (state, { meta }) =>
        beginRequest(state.mutation, meta.requestId),
      )
      .addCase(addCoupon.fulfilled, (state, { meta, payload }) => {
        if (state.mutation.requestId !== meta.requestId) return;
        finishRequest(state.mutation, meta.requestId, null);
        // Prepend the new coupon so the available list is current.
        if (state.available.data) {
          state.available.data = [payload, ...state.available.data];
        } else {
          invalidateLists(state);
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
        if (state.available.data) {
          state.available.data = state.available.data.map((coupon) =>
            coupon.id === payload.id ? payload : coupon,
          );
        }
        // The change just wrote an audit entry; force the trail to reload.
        delete state.activity[payload.id];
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
        // The coupon moved to the deleted list; drop it from available and
        // refresh the deleted cache on the next tab visit.
        if (state.available.data) {
          state.available.data = state.available.data.filter((coupon) => coupon.id !== payload);
        }
        state.deleted = requestState<CouponDto[] | null>(null);
      })
      .addCase(removeCoupon.rejected, (state, { meta, payload }) => {
        failRequest(state.mutation, meta.requestId, payload, meta.aborted);
      })
      .addCase(loadCouponActivity.pending, (state, { meta }) => {
        const entry = state.activity[meta.arg] ?? requestState<CouponActivityDto[] | null>(null);
        beginRequest(entry, meta.requestId);
        state.activity[meta.arg] = entry;
      })
      .addCase(loadCouponActivity.fulfilled, (state, { meta, payload }) => {
        const entry = state.activity[payload.id] ?? requestState<CouponActivityDto[] | null>(null);
        finishRequest<CouponActivityDto[] | null>(entry, meta.requestId, payload.items);
        state.activity[payload.id] = entry;
      })
      .addCase(loadCouponActivity.rejected, (state, { meta, payload }) => {
        const entry = state.activity[meta.arg] ?? requestState<CouponActivityDto[] | null>(null);
        failRequest(entry, meta.requestId, payload, meta.aborted);
        state.activity[meta.arg] = entry;
      })
      .addCase(signOut.fulfilled, initialState)
      .addCase(authenticationSucceeded, initialState);
  },
});

export default couponsSlice.reducer;
