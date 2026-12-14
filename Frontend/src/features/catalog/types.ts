export type CategoryDto = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
};

export type CatalogVariantDto = {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  isDefault: boolean;
  available: number;
};

export type CatalogProductDto = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: CategoryDto;
  brand: { id: string; name: string; slug: string };
  currency: "USD";
  priceFromCents: number | null;
  available: number;
  offerPercent: number | null;
  offerLabel: string | null;
  offerEndsAt: string | null;
  variants: CatalogVariantDto[];
};

export type CatalogQuery = {
  category?: string;
  q?: string;
  page?: number;
  pageSize?: number;
};

export type CatalogPageDto = {
  items: CatalogProductDto[];
  total: number;
  page: number;
  pageSize: number;
};