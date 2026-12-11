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
  AdminBrandDto,
  AdminCategoryDto,
  AdminProductDto,
  AdminProductPageDto,
  AdminWarehouseDto,
} from "./types";

export const loadProducts = createApiThunk<AdminProductPageDto, Parameters<typeof api.listAdminProducts>[0]>(
  "adminCatalog/loadProducts",
  async (query, { rejectWithValue }) => {
    try {
      return await api.listAdminProducts(query);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

export const loadProduct = createApiThunk<AdminProductDto, string>(
  "adminCatalog/loadProduct",
  async (id, { rejectWithValue }) => {
    try {
      return await api.getAdminProduct(id);
    } catch (error) {
      return rejectWithValue(toApiProblem(error));
    }
  },
);

const initialState = () => ({
  list: requestState<AdminProductPageDto | null>(null),
  detail: requestState<AdminProductDto | null>(null),
  categories: requestState<AdminCategoryDto[] | null>(null),
  brands: requestState<AdminBrandDto[] | null>(null),
  warehouses: requestState<AdminWarehouseDto[] | null>(null),
});

const authenticationSucceeded = "auth/authenticate/fulfilled";

const adminCatalogSlice = createSlice({
  name: "adminCatalog",
  initialState: initialState(),
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loadProducts.pending, (state, { meta }) =>
        beginRequest(state.list, meta.requestId),
      )
      .addCase(loadProducts.fulfilled, (state, { meta, payload }) => {
        finishRequest<AdminProductPageDto | null>(state.list, meta.requestId, payload);
      })
      .addCase(loadProducts.rejected, (state, { meta, payload }) => {
        failRequest(state.list, meta.requestId, payload, meta.aborted);
      })
      .addCase(loadProduct.pending, (state, { meta }) => {
        if (state.detail.data?.id !== meta.arg) state.detail.data = null;
        beginRequest(state.detail, meta.requestId);
      })
      .addCase(loadProduct.fulfilled, (state, { meta, payload }) => {
        finishRequest<AdminProductDto | null>(state.detail, meta.requestId, payload);
      })
      .addCase(loadProduct.rejected, (state, { meta, payload }) => {
        failRequest(state.detail, meta.requestId, payload, meta.aborted);
      })
      .addCase(signOut.fulfilled, initialState)
      .addCase(authenticationSucceeded, initialState);
  },
});

export default adminCatalogSlice.reducer;
