import { fixtureCategories, fixtureProduct, fixtureProducts } from "../../lib/fixtures/catalog";
import { fixtureDelay } from "../../lib/fixtures/runtime";
import type { CatalogPageDto, CatalogProductDto, CatalogQuery, CategoryDto } from "./types";

export async function listCategories(): Promise<{ items: CategoryDto[] }> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(220);
  return fixtureCategories();
}

export async function listProducts(query: CatalogQuery = {}): Promise<CatalogPageDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(300);
  return fixtureProducts(query);
}

export async function getProduct(slug: string): Promise<CatalogProductDto> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay();
  return fixtureProduct(slug);
}