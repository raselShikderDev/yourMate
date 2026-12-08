import { apiClient } from "../../lib/api/client";
import type { CatalogPageDto, CatalogProductDto, CatalogQuery, CategoryDto } from "./types";

export async function listCategories(): Promise<{ items: CategoryDto[] }> {
  return apiClient.get('/store/categories').then((res) => res.data);
}

export async function listProducts(query: CatalogQuery = {}): Promise<CatalogPageDto> {
  return apiClient.get('/store/products', { params: query }).then((res) => res.data);
}

export async function getProduct(slug: string): Promise<CatalogProductDto> {
  return apiClient.get(`/store/products/${slug}`).then((res) => res.data);
}