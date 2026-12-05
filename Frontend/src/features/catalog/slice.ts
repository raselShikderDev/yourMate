import { createSlice } from "@reduxjs/toolkit";
import { beginRequest, createApiThunk, failRequest, finishRequest, requestState, toApiProblem } from "../../lib/api/async-state";
import * as api from "./api";
import type { CatalogPageDto, CatalogProductDto, CatalogQuery, CategoryDto } from "./types";

export const loadCategories = createApiThunk<CategoryDto[]>("catalog/loadCategories", async (_, { rejectWithValue }) => {
  try { return (await api.listCategories()).items; }
  catch (error) { return rejectWithValue(toApiProblem(error)); }
});

export const loadProducts = createApiThunk<CatalogPageDto, CatalogQuery>("catalog/loadProducts", async (query, { rejectWithValue }) => {
  try { return await api.listProducts(query); }
  catch (error) { return rejectWithValue(toApiProblem(error)); }
});

export const loadProduct = createApiThunk<CatalogProductDto, string>("catalog/loadProduct", async (slug, { rejectWithValue }) => {
  try { return await api.getProduct(slug); }
  catch (error) { return rejectWithValue(toApiProblem(error)); }
});

const catalogSlice = createSlice({
  name: "catalog",
  initialState: {
    categories: requestState<CategoryDto[]>([]),
    products: requestState<CatalogPageDto | null>(null),
    product: requestState<CatalogProductDto | null>(null),
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadCategories.pending, (state, action) => beginRequest(state.categories, action.meta.requestId))
      .addCase(loadCategories.fulfilled, (state, action) => finishRequest(state.categories, action.meta.requestId, action.payload))
      .addCase(loadCategories.rejected, (state, action) => failRequest(state.categories, action.meta.requestId, action.payload, action.meta.aborted))
      .addCase(loadProducts.pending, (state, action) => beginRequest(state.products, action.meta.requestId))
      .addCase(loadProducts.fulfilled, (state, action) => finishRequest<CatalogPageDto | null>(state.products, action.meta.requestId, action.payload))
      .addCase(loadProducts.rejected, (state, action) => failRequest(state.products, action.meta.requestId, action.payload, action.meta.aborted))
      .addCase(loadProduct.pending, (state, action) => beginRequest(state.product, action.meta.requestId))
      .addCase(loadProduct.fulfilled, (state, action) => finishRequest<CatalogProductDto | null>(state.product, action.meta.requestId, action.payload))
      .addCase(loadProduct.rejected, (state, action) => failRequest(state.product, action.meta.requestId, action.payload, action.meta.aborted));
  },
});

export default catalogSlice.reducer;