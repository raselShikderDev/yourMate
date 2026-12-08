export type ReviewDto = {
  id: string;
  rating: number;
  title: string | null;
  body: string | null;
  authorFirstName: string;
  createdAt: string;
};

export type ProductReviewsDto = {
  items: ReviewDto[];
  total: number;
  page: number;
  pageSize: number;
  averageRating: number | null;
};

export type ReviewInput = {
  rating: number;
  title?: string;
  body?: string;
};
