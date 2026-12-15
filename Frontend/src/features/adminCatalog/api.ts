import { apiClient } from "../../lib/api/client";
import type {
  AdminBrandDto,
  AdminCategoryDto,
  AdminProductDto,
  AdminProductPageDto,
  AdminWarehouseDto,
  MovementDto,
  ProductStatus,
} from "./types";

const base = "/admin/catalog";

// ---- Products ----
export async function listAdminProducts(query: {
  page?: number;
  pageSize?: number;
  status?: ProductStatus;
  q?: string;
} = {}): Promise<AdminProductPageDto> {
  return apiClient.get(`${base}/products`, { params: query }).then((res) => res.data);
}

export async function getAdminProduct(id: string): Promise<AdminProductDto> {
  return apiClient.get(`${base}/products/${id}`).then((res) => res.data);
}

export type CreateProductInput = {
  name: string;
  slug: string;
  description: string;
  status: ProductStatus;
  categoryId: string;
  brandId: string;
  variants: {
    sku: string;
    name: string;
    priceCents: number;
    isDefault?: boolean;
  }[];
};

export async function createProduct(input: CreateProductInput): Promise<AdminProductDto> {
  return apiClient.post(`${base}/products`, input).then((res) => res.data);
}

export type UpdateProductInput = Partial<{
  name: string;
  slug: string;
  description: string;
  status: ProductStatus;
  categoryId: string;
  brandId: string;
  offerPercent: number | null;
  offerLabel: string | null;
  offerEndsAt: string | null;
}>;

export async function updateProduct(
  id: string,
  input: UpdateProductInput,
): Promise<AdminProductDto> {
  return apiClient.patch(`${base}/products/${id}`, input).then((res) => res.data);
}

/** Archive (soft delete) a product so historical order items stay valid. */
export async function archiveProduct(id: string): Promise<AdminProductDto> {
  return apiClient.post(`${base}/products/${id}/archive`).then((res) => res.data);
}

// ---- Variants ----
export type CreateVariantInput = {
  sku: string;
  name: string;
  priceCents: number;
  isDefault: boolean;
};

export async function createVariant(
  productId: string,
  input: CreateVariantInput,
): Promise<AdminProductDto> {
  return apiClient.post(`${base}/products/${productId}/variants`, input).then((res) => res.data);
}

export type UpdateVariantInput = Partial<{
  sku: string;
  name: string;
  priceCents: number;
  isDefault: boolean;
}>;

export async function updateVariant(
  variantId: string,
  input: UpdateVariantInput,
): Promise<AdminProductDto> {
  return apiClient.patch(`${base}/variants/${variantId}`, input).then((res) => res.data);
}

// ---- Categories ----
export async function listCategories(): Promise<{ items: AdminCategoryDto[] }> {
  return apiClient.get(`${base}/categories`).then((res) => res.data);
}

export type CategoryInput = {
  name: string;
  slug: string;
  description?: string | null;
  parentId?: string | null;
};

export async function createCategory(input: CategoryInput): Promise<AdminCategoryDto> {
  return apiClient.post(`${base}/categories`, input).then((res) => res.data);
}

export async function updateCategory(
  id: string,
  input: Partial<CategoryInput>,
): Promise<AdminCategoryDto> {
  return apiClient.patch(`${base}/categories/${id}`, input).then((res) => res.data);
}

// ---- Brands ----
export async function listBrands(): Promise<{ items: AdminBrandDto[] }> {
  return apiClient.get(`${base}/brands`).then((res) => res.data);
}

export type BrandInput = {
  name: string;
  slug: string;
  description?: string | null;
};

export async function createBrand(input: BrandInput): Promise<AdminBrandDto> {
  return apiClient.post(`${base}/brands`, input).then((res) => res.data);
}

export async function updateBrand(
  id: string,
  input: Partial<BrandInput>,
): Promise<AdminBrandDto> {
  return apiClient.patch(`${base}/brands/${id}`, input).then((res) => res.data);
}

// ---- Inventory ----
export async function listWarehouses(): Promise<{ items: AdminWarehouseDto[] }> {
  return apiClient.get(`${base}/warehouses`).then((res) => res.data);
}

export async function listMovements(variantId: string): Promise<{ items: MovementDto[] }> {
  return apiClient.get(`${base}/variants/${variantId}/movements`).then((res) => res.data);
}

export type AdjustInventoryInput = {
  variantId: string;
  warehouseId: string;
  /** Signed delta: positive restocks, negative writes down. */
  delta: number;
  reason: string;
};

export async function adjustInventory(
  input: AdjustInventoryInput,
): Promise<{ variantId: string; warehouseId: string; onHand: number; delta: number }> {
  return apiClient.post(`${base}/inventory/adjust`, input).then((res) => res.data);
}

// ---- Activity / audit trail ----
export type ProductActivityDto = {
  id: string;
  createdAt: string;
  action: string;
  actor: { firstName: string; lastName: string; email: string } | null;
  before: unknown;
  after: unknown;
  note: string | null;
};

export async function listProductActivity(
  productId: string,
): Promise<{ items: ProductActivityDto[] }> {
  return apiClient.get(`${base}/products/${productId}/activity`).then((res) => res.data);
}
