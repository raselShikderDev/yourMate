export type ProductStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

export type AdminVariantDto = {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  isDefault: boolean;
  available: number;
};

export type AdminProductDto = {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: ProductStatus;
  categoryId: string;
  categoryName: string;
  brandId: string;
  brandName: string;
  offerPercent: number | null;
  offerLabel: string | null;
  offerEndsAt: string | null;
  /** Total on-hand across every variant and warehouse. */
  onHand: number;
  variants: AdminVariantDto[];
  createdAt: string;
  updatedAt: string;
};

export type AdminProductPageDto = {
  items: AdminProductDto[];
  total: number;
  page: number;
  pageSize: number;
};

export type AdminCategoryDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  productCount: number;
};

export type AdminBrandDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  productCount: number;
};

export type AdminWarehouseDto = {
  id: string;
  code: string;
  name: string;
};

export type MovementDto = {
  id: string;
  variantId: string;
  warehouseId: string;
  quantity: number;
  type: string;
  reason: string | null;
  createdAt: string;
};
