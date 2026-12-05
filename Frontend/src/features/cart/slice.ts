import { createSlice, isAnyOf } from "@reduxjs/toolkit";
import { beginRequest, createApiThunk, failRequest, finishRequest, requestState, toApiProblem } from "../../lib/api/async-state";
import * as api from "./api";
import type { AddCartItemInput, CartDto, UpdateCartItemInput } from "./types";

export const loadCart = createApiThunk<CartDto>("cart/loadCart", async (_, { rejectWithValue }) => {
  try { return await api.getCart(); }
  catch (error) { return rejectWithValue(toApiProblem(error)); }
});

export const addItem = createApiThunk<CartDto, AddCartItemInput>("cart/addItem", async (input, { rejectWithValue }) => {
  try { return await api.addCartItem(input); }
  catch (error) { return rejectWithValue(toApiProblem(error)); }
});

export const updateItem = createApiThunk<CartDto, UpdateCartItemInput & { variantId: string }>(
  "cart/updateItem",
  async ({ variantId, quantity }, { rejectWithValue }) => {
    try { return await api.updateCartItem(variantId, { quantity }); }
    catch (error) { return rejectWithValue(toApiProblem(error)); }
  },
);

export const removeItem = createApiThunk<CartDto, string>("cart/removeItem", async (variantId, { rejectWithValue }) => {
  try { return await api.removeCartItem(variantId); }
  catch (error) { return rejectWithValue(toApiProblem(error)); }
});

const cartSlice = createSlice({
  name: "cart",
  initialState: requestState<CartDto | null>(null),
  reducers: {
    clearCartState: () => requestState<CartDto | null>(null),
  },
  extraReducers: (builder) => {
    builder
      .addMatcher(isAnyOf(loadCart.pending, addItem.pending, updateItem.pending, removeItem.pending), (state, action) => {
        beginRequest(state, action.meta.requestId);
      })
      .addMatcher(isAnyOf(loadCart.fulfilled, addItem.fulfilled, updateItem.fulfilled, removeItem.fulfilled), (state, action) => {
        finishRequest<CartDto | null>(state, action.meta.requestId, action.payload);
      })
      .addMatcher(isAnyOf(loadCart.rejected, addItem.rejected, updateItem.rejected, removeItem.rejected), (state, action) => {
        failRequest(state, action.meta.requestId, action.payload, action.meta.aborted);
      });
  },
});

export const { clearCartState } = cartSlice.actions;
export default cartSlice.reducer;