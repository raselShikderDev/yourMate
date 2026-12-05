import type {
  CatalogPageDto,
  CatalogProductDto,
  CatalogQuery,
  CatalogVariantDto,
  CategoryDto,
} from "../../features/catalog/types";
import { fixtureError, fixtureId, invalidField } from "./runtime";

const categories: CategoryDto[] = [
  { id: fixtureId(2, 1), name: "Carry", slug: "carry", description: "Bags and organizers for lighter days." },
  { id: fixtureId(2, 2), name: "Desk", slug: "desk", description: "Useful objects for a calmer workspace." },
  { id: fixtureId(2, 3), name: "Home", slug: "home", description: "Everyday essentials for slower routines." },
  { id: fixtureId(2, 4), name: "Outdoor", slug: "outdoor", description: "Easy-to-pack gear for time outside." },
];

const brands = [
  { id: fixtureId(3, 1), name: "Fieldwork", slug: "fieldwork" },
  { id: fixtureId(3, 2), name: "Stillform", slug: "stillform" },
  { id: fixtureId(3, 3), name: "Northline", slug: "northline" },
  { id: fixtureId(3, 4), name: "Good Measure", slug: "good-measure" },
  { id: fixtureId(3, 5), name: "Open Country", slug: "open-country" },
];

type ProductSpec = readonly [
  category: string,
  brand: string,
  slug: string,
  name: string,
  description: string,
  cents: number,
  variants: readonly string[],
];

const specs: readonly ProductSpec[] = [
  ["carry", "fieldwork", "waypoint-daypack", "Waypoint Daypack", "A compact daypack with a padded laptop sleeve and a quick-access front pocket.", 7900, ["Slate", "Sand", "Moss"]],
  ["carry", "northline", "cross-town-sling", "Cross Town Sling", "An adjustable sling with a soft-lined pocket for your phone.", 4200, ["Charcoal", "Clay", "Olive"]],
  ["carry", "stillform", "market-canvas-tote", "Market Canvas Tote", "Heavy cotton canvas with a flat base for groceries and books.", 2800, ["Natural", "Ink", "Rust"]],
  ["carry", "fieldwork", "route-tech-pouch", "Route Tech Pouch", "A zip-open organizer that keeps chargers and cables easy to find.", 3400, ["Slate", "Moss", "Sand"]],
  ["carry", "northline", "weekend-duffel", "Weekend Duffel", "A soft-sided overnight bag with a separate pocket for shoes.", 9600, ["Charcoal", "Forest", "Stone"]],
  ["carry", "good-measure", "packing-cubes", "Packing Cubes", "Lightweight mesh organizers that make a full bag easier to unpack.", 2400, ["Small Set", "Mixed Set"]],
  ["carry", "open-country", "transit-wallet", "Transit Wallet", "A slim zip wallet with room for cards, folded notes, and a key.", 2200, ["Ink", "Olive"]],
  ["carry", "fieldwork", "commute-laptop-sleeve", "Commute Laptop Sleeve", "A padded sleeve with a low-profile magnetic closure.", 3800, ["13-inch", "15-inch", "16-inch"]],
  ["desk", "stillform", "arc-desk-mat", "Arc Desk Mat", "A wipe-clean mat with a grippy backing and room for a keyboard and mouse.", 3600, ["Graphite", "Sand", "Olive"]],
  ["desk", "good-measure", "grid-notebook", "Grid Notebook", "Lay-flat binding and a subtle dot grid for notes and sketches.", 1400, ["Sand", "Indigo", "Pine"]],
  ["desk", "northline", "pivot-laptop-stand", "Pivot Laptop Stand", "A folding aluminum stand that raises your screen without taking over the desk.", 5400, ["Silver", "Graphite", "Stone"]],
  ["desk", "stillform", "tidy-tray", "Tidy Tray", "A shallow desk tray for headphones, pens, and other small things.", 2400, ["Ash", "Walnut", "Blackened Ash"]],
  ["desk", "good-measure", "draft-pen", "Draft Pen", "A refillable aluminum pen with a smooth twist mechanism.", 1800, ["Graphite", "Silver", "Indigo"]],
  ["desk", "fieldwork", "cord-keepers", "Cord Keepers", "Soft cable loops that keep everyday chargers together.", 900, ["Neutral Set", "Earth Set"]],
  ["desk", "stillform", "focus-task-lamp", "Focus Task Lamp", "A directional desk lamp with a warm, dimmable beam.", 8900, ["Graphite", "Oat", "Sage"]],
  ["desk", "good-measure", "weekly-desk-pad", "Weekly Desk Pad", "Undated tear-off pages with room for a week's priorities.", 1200, ["One Pad", "Two-Pack"]],
  ["home", "stillform", "dune-stoneware-mug", "Dune Stoneware Mug", "A hand-glazed mug with a broad handle for the first cup of the day.", 1800, ["Oat", "Clay", "Charcoal"]],
  ["home", "good-measure", "linen-tea-towel", "Linen Tea Towel", "Washed linen with a hanging loop and a soft, absorbent weave.", 1600, ["Natural", "Olive", "Stripe"]],
  ["home", "stillform", "ridge-serving-bowl", "Ridge Serving Bowl", "A low stoneware bowl for serving salads, sides, and snacks.", 4200, ["Oat", "Slate", "Ochre"]],
  ["home", "open-country", "cabin-throw", "Cabin Throw", "A textured cotton throw that folds neatly over the arm of a chair.", 6500, ["Mist", "Tobacco", "Forest"]],
  ["home", "good-measure", "stack-glass-set", "Stack Glass Set", "Four stackable glasses with thick bases for everyday drinks.", 3200, ["Clear", "Smoke", "Amber"]],
  ["home", "stillform", "everyday-carafe", "Everyday Carafe", "A narrow glass carafe sized for the table or fridge door.", 2800, ["Clear", "Smoke"]],
  ["home", "good-measure", "woven-coaster-set", "Woven Coaster Set", "Four tightly woven coasters with a low profile.", 1200, ["Natural", "Charcoal"]],
  ["outdoor", "open-country", "summit-insulated-bottle", "Summit Insulated Bottle", "A stainless steel bottle with a leak-resistant cap and carry loop.", 3400, ["700 mL Slate", "700 mL Moss", "1 L Sand"]],
  ["outdoor", "northline", "headland-picnic-blanket", "Headland Picnic Blanket", "A packable blanket with a water-resistant underside.", 4900, ["Fern", "Sand", "Ink"]],
  ["outdoor", "open-country", "camp-cup", "Camp Cup", "A lightweight enameled cup for early mornings outside.", 1600, ["Forest", "Cream", "Rust"]],
  ["outdoor", "fieldwork", "trail-roll-top", "Trail Roll Top", "A roll-top dry bag that separates damp gear from the rest of your pack.", 2600, ["5 L", "10 L", "15 L"]],
  ["outdoor", "northline", "folding-sit-pad", "Folding Sit Pad", "A ridged foam pad that folds down to fit in a side pocket.", 1400, ["Moss", "Graphite"]],
  ["outdoor", "open-country", "ridge-cap", "Ridge Cap", "A quick-drying cap with a soft brim and adjustable back strap.", 2400, ["Clay", "Sand", "Forest"]],
  ["outdoor", "good-measure", "camp-cutlery-kit", "Camp Cutlery Kit", "A compact stainless steel cutlery set in a washable sleeve.", 1900, ["Stone", "Moss"]],
];

const products: CatalogProductDto[] = specs.map(([categorySlug, brandSlug, slug, name, description, cents, options], index) => {
  const category = categories.find((item) => item.slug === categorySlug);
  const brand = brands.find((item) => item.slug === brandSlug);
  if (!category || !brand) throw new Error(`Invalid catalog fixture: ${slug}`);

  const variants = options.map((option, optionIndex): CatalogVariantDto => ({
    id: fixtureId(5, (index + 1) * 10 + optionIndex),
    sku: `SM-${String(index + 1).padStart(3, "0")}-${optionIndex + 1}`,
    name: option,
    priceCents: cents + optionIndex * 200,
    isDefault: optionIndex === 0,
    available: (index * 7 + optionIndex * 5 + 12) % 29,
  }));

  return {
    id: fixtureId(4, index + 1),
    slug, name, description, category, brand, variants,
    currency: "USD",
    priceFromCents: cents,
    available: variants.reduce((sum, variant) => sum + variant.available, 0),
  };
});

const variantsById = new Map<string, { product: CatalogProductDto; variant: CatalogVariantDto }>();
for (const product of products) {
  for (const variant of product.variants) variantsById.set(variant.id, { product, variant });
}

export function fixtureVariant(variantId: string) {
  const result = variantsById.get(variantId);
  return result ? structuredClone(result) : undefined;
}

export function fixtureCategories(): { items: CategoryDto[] } {
  return { items: structuredClone(categories) };
}

export function fixtureProducts(query: CatalogQuery): CatalogPageDto {
  const { page = 1, pageSize = 12 } = query;
  if (!Number.isInteger(page) || page < 1 || page > 1_000_000) {
    invalidField("query.page", "Choose a page between 1 and 1,000,000");
  }
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    invalidField("query.pageSize", "Choose a page size between 1 and 50");
  }
  const category = query.category?.trim();
  const rawSearch = query.q?.trim();
  if (category && category.length > 120) invalidField("query.category", "Use at most 120 characters");
  if (rawSearch && rawSearch.length > 120) invalidField("query.q", "Use at most 120 characters");
  const search = rawSearch?.toLowerCase();
  const matching = products.filter((product) =>
    (!category || product.category.slug === category) &&
    (!search || product.name.toLowerCase().includes(search) || product.description.toLowerCase().includes(search)),
  ).sort((left, right) => left.name.localeCompare(right.name, "en-US") || left.id.localeCompare(right.id));
  const start = (page - 1) * pageSize;
  return { items: structuredClone(matching.slice(start, start + pageSize)), total: matching.length, page, pageSize };
}

export function fixtureProduct(slug: string): CatalogProductDto {
  if (slug.length > 200 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    invalidField("params.slug", "Use a lowercase product slug");
  }
  const product = products.find((item) => item.slug === slug);
  if (!product) throw fixtureError(404, "Product not found");
  return structuredClone(product);
}