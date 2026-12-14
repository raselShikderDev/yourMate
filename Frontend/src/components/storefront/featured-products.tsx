import type { CatalogProductDto } from "@/features/catalog/types";
import { ProductCard } from "./product-card";

export function FeaturedProducts({ products }: { products: CatalogProductDto[] }) {
  return (
    <section aria-label="Featured products" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-accent-foreground">
        Handpicked for you
      </p>
      <h2 className="mt-2 font-display text-3xl tracking-tight">Featured products</h2>
      <p className="text-sm text-muted-foreground">A curated selection of customer favorites.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
