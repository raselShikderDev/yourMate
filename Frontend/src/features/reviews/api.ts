import { apiClient } from "../../lib/api/client";
import type { ProductReviewsDto, ReviewInput } from "./types";

export async function listProductReviews(
  slug: string,
  query: { page?: number; pageSize?: number } = {},
): Promise<ProductReviewsDto> {
  return apiClient.get(`/store/products/${slug}/reviews`, { params: query }).then((res) => res.data);
}

export async function createReview(
  slug: string,
  input: ReviewInput,
): Promise<ProductReviewsDto> {
  return apiClient.post(`/store/products/${slug}/reviews`, input).then((res) => res.data);
}

export async function deleteReview(slug: string, reviewId: string): Promise<{ deleted: boolean }> {
  return apiClient.delete(`/store/products/${slug}/reviews/${reviewId}`).then((res) => res.data);
}
