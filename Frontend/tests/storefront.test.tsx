import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";
import CartPage from "@/app/(shop)/cart/page";
import ProductPage from "@/app/(shop)/products/[slug]/page";
import { ApiError } from "@/lib/api/errors";
import * as cartApi from "@/features/cart/api";
import { addItem } from "@/features/cart/slice";
import cartReducer from "@/features/cart/slice";
import * as catalogApi from "@/features/catalog/api";
import catalogReducer from "@/features/catalog/slice";
import authReducer from "@/features/auth/slice";
import type { CatalogProductDto } from "@/features/catalog/types";

vi.mock("next/navigation", () => ({
  useParams: () => ({ slug: "waypoint-daypack" }),
}));

const pack: CatalogProductDto = {
  id: "10000000-0000-4000-8000-020000000001",
  slug: "waypoint-daypack",
  name: "Waypoint Daypack",
  description: "A compact carry for the workday and beyond.",
  category: { id: "carry", name: "Everyday carry", slug: "carry", description: null },
  brand: { id: "waypoint", name: "Waypoint", slug: "waypoint" },
  currency: "USD",
  priceFromCents: 7900,
  available: 8,
  offerPercent: null,
  offerLabel: null,
  offerEndsAt: null,
  variants: [
    { id: "10000000-0000-4000-8000-030000000001", name: "Slate", sku: "WP-SLATE", isDefault: true, priceCents: 7900, available: 8 },
    { id: "10000000-0000-4000-8000-030000000002", name: "Dune", sku: "WP-DUNE", isDefault: false, priceCents: 8100, available: 0 },
  ],
};

function testStore() {
  return configureStore({
    reducer: { auth: authReducer, cart: cartReducer, catalog: catalogReducer },
    devTools: false,
  });
}

describe("yourMate product and cart pages", () => {
  it("updates price and stock on variant selection and adds an available variant", async () => {
    const user = userEvent.setup();
    const store = testStore();
    const slate = pack.variants[0];
    const dune = pack.variants[1];
    if (!slate || !dune) throw new Error("Expected both test variants");

    vi.spyOn(catalogApi, "getProduct").mockResolvedValue(pack);
    const load = vi.spyOn(cartApi, "getCart").mockResolvedValue({
      id: "preview-cart", currency: "USD", items: [], itemCount: 0, subtotalCents: 0,
    });
    const add = vi.spyOn(cartApi, "addCartItem").mockResolvedValue({
      id: "preview-cart",
      currency: "USD",
      items: [{
        variantId: slate.id, productId: pack.id, productName: pack.name, slug: pack.slug,
        variantName: slate.name, sku: slate.sku, unitPriceCents: slate.priceCents,
        quantity: 1, lineTotalCents: slate.priceCents, available: slate.available, isAvailable: true,
      }],
      itemCount: 1,
      subtotalCents: slate.priceCents,
    });

    render(<Provider store={store}><ProductPage /></Provider>);

    const select = await screen.findByRole("combobox", { name: "Variant" });
    const addButton = screen.getByRole("button", { name: "Add to cart" });

    await user.selectOptions(select, dune.id);
    expect(screen.getByText("$81.00")).toBeVisible();
    expect(screen.getByText("Out of stock", { exact: true })).toBeVisible();
    expect(addButton).toBeDisabled();

    await user.selectOptions(select, slate.id);
    expect(addButton).toBeEnabled();
    await user.click(addButton);

    expect(await screen.findByText("Added Waypoint Daypack — Slate to your cart.")).toBeVisible();
    expect(load).toHaveBeenCalledOnce();
    expect(add).toHaveBeenCalledWith({ variantId: slate.id, quantity: 1 });
    expect(screen.getByRole("link", { name: "View cart" })).toHaveAttribute("href", "/cart");
  });

  it("preserves the current cart on a failed update, retries it, then removes the last line", async () => {
    const user = userEvent.setup();
    const store = testStore();
    vi.spyOn(catalogApi, "getProduct").mockResolvedValue(pack);
    const product = await catalogApi.getProduct("waypoint-daypack");
    const variant = product.variants.find((item) => item.available >= 2);
    if (!variant) throw new Error("Expected a Daypack variant with at least two units");

    const cartWith = (quantity: number) => ({
      id: "preview-cart",
      currency: "USD" as const,
      items: [{
        variantId: variant.id, productId: pack.id, productName: pack.name, slug: pack.slug,
        variantName: variant.name, sku: variant.sku, unitPriceCents: variant.priceCents,
        quantity, lineTotalCents: variant.priceCents * quantity, available: variant.available, isAvailable: true,
      }],
      itemCount: quantity,
      subtotalCents: variant.priceCents * quantity,
    });
    vi.spyOn(cartApi, "addCartItem").mockResolvedValue(cartWith(1));
    vi.spyOn(cartApi, "getCart").mockResolvedValue(cartWith(1));
    vi.spyOn(cartApi, "updateCartItem").mockResolvedValue(cartWith(2));
    vi.spyOn(cartApi, "removeCartItem").mockResolvedValue({
      id: "preview-cart", currency: "USD", items: [], itemCount: 0, subtotalCents: 0,
    });

    await store.dispatch(addItem({ variantId: variant.id, quantity: 1 })).unwrap();

    vi.spyOn(cartApi, "updateCartItem").mockRejectedValueOnce(new ApiError({
      status: 409,
      title: "Conflict",
      detail: "Stock changed. Try the update again.",
      fieldErrors: [],
    }));

    render(<Provider store={store}><CartPage /></Provider>);
    const label = `${product.name} — ${variant.name}`;
    const controls = screen.getByRole("group", { name: `Cart controls for ${label}` });
    await user.click(within(controls).getByRole("button", { name: `Increase quantity of ${label}` }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Stock changed.");
    expect(store.getState().cart.data?.itemCount).toBe(1);

    await user.click(screen.getByRole("button", { name: "Retry change" }));
    await waitFor(() => {
      expect(store.getState().cart.data?.itemCount).toBe(2);
      expect(store.getState().cart.data?.subtotalCents).toBe(variant.priceCents * 2);
    });

    await user.click(within(controls).getByRole("button", { name: `Remove ${label} from cart` }));
    expect(await screen.findByRole("heading", { name: "Your cart is empty" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Browse products" })).toHaveAttribute("href", "/products");
  });
});