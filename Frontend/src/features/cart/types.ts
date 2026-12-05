export type CartItemDto = {
  variantId: string;
  productId: string;
  productName: string;
  slug: string;
  variantName: string;
  sku: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  available: number;
  isAvailable: boolean;
};

export type CartDto = {
  id: string;
  currency: "USD";
  items: CartItemDto[];
  itemCount: number;
  subtotalCents: number;
};

export type AddCartItemInput = { variantId: string; quantity: number };
export type UpdateCartItemInput = { quantity: number };