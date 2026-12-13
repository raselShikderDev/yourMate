import { Tag } from "lucide-react";
import Link from "next/link";
import type { CategoryDto } from "@/features/catalog/types";

export function CategoriesGrid({ categories }: { categories: CategoryDto[] }) {
  return (
    <section aria-label="Shop by category" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h2 className="font-display text-3xl tracking-tight">Shop by category</h2>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/products?category=${category.slug}`}
            aria-label={`Shop ${category.name}`}
            className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card p-4 text-center text-card-foreground transition hover:bg-accent hover:text-accent-foreground"
          >
            <span className="grid size-12 place-items-center rounded-md bg-accent text-accent-foreground">
              <Tag size={20} aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold">{category.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
