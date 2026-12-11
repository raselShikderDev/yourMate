"use client";

import { useEffect, useState, type FormEvent } from "react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-card-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";
const labelClass = "flex flex-col gap-1 text-sm font-semibold";

type Category = { id: string; name: string; slug: string; description: string | null; parentId: string | null; productCount: number };
type Brand = { id: string; name: string; slug: string; description: string | null; productCount: number };

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // category form
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catSlugTouched, setCatSlugTouched] = useState(false);
  const [catParent, setCatParent] = useState("");

  // brand form
  const [brandName, setBrandName] = useState("");
  const [brandSlug, setBrandSlug] = useState("");
  const [brandSlugTouched, setBrandSlugTouched] = useState(false);

  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [cats, brs] = await Promise.all([
        fetch("/api/v1/admin/catalog/categories", { credentials: "include" }).then((r) => r.json()),
        fetch("/api/v1/admin/catalog/brands", { credentials: "include" }).then((r) => r.json()),
      ]);
      setCategories(cats.items);
      setBrands(brs.items);
    } catch {
      setError("Couldn't load categories and brands.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/admin/catalog/categories", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName.trim(),
          slug: (catSlugTouched ? catSlug : slugify(catName)).trim(),
          ...(catParent ? { parentId: catParent } : {}),
        }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail ?? "Couldn't create the category.");
      }
      setCatName(""); setCatSlug(""); setCatSlugTouched(false); setCatParent("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't create the category.");
    } finally {
      setBusy(false);
    }
  }

  async function createBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/admin/catalog/brands", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: brandName.trim(), slug: (brandSlugTouched ? brandSlug : slugify(brandName)).trim() }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail ?? "Couldn't create the brand.");
      }
      setBrandName(""); setBrandSlug(""); setBrandSlugTouched(false);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't create the brand.");
    } finally {
      setBusy(false);
    }
  }

  async function renameCategory(id: string, current: string) {
    const name = window.prompt("Rename category", current);
    if (!name || name.trim() === current) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/v1/admin/catalog/categories/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail ?? "Couldn't rename the category.");
      }
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't rename the category.");
    } finally {
      setBusy(false);
    }
  }

  async function renameBrand(id: string, current: string) {
    const name = window.prompt("Rename brand", current);
    if (!name || name.trim() === current) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/v1/admin/catalog/brands/${id}`, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail ?? "Couldn't rename the brand.");
      }
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't rename the brand.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="yourMate / catalog"
        title="Categories & brands"
        description="Organize the catalog taxonomy. Categories can nest; brands are flat."
      />

      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

      {loading ? (
        <p role="status" className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 text-base font-semibold">Categories</h2>
            <ul className="mb-4 space-y-1">
              {categories.map((category) => (
                <li key={category.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 text-sm">
                  <div>
                    <p className="font-semibold">{category.name}</p>
                    <p className="text-xs text-muted-foreground">{category.slug} · {category.productCount} product{category.productCount === 1 ? "" : "s"}</p>
                  </div>
                  <button type="button" className="text-xs text-accent-foreground" onClick={() => void renameCategory(category.id, category.name)}>Rename</button>
                </li>
              ))}
            </ul>
            <form onSubmit={createCategory} className="space-y-3 border-t border-border pt-4">
              <h3 className="text-sm font-semibold">Add category</h3>
              <label className={labelClass}>Name<input className={fieldClass} value={catName} required onChange={(e) => { setCatName(e.target.value); if (!catSlugTouched) setCatSlug(slugify(e.target.value)); }} /></label>
              <label className={labelClass}>Slug<input className={fieldClass} value={catSlug} required onChange={(e) => { setCatSlugTouched(true); setCatSlug(e.target.value); }} /></label>
              <label className={labelClass}>Parent (optional)
                <select className={fieldClass} value={catParent} onChange={(e) => setCatParent(e.target.value)}>
                  <option value="">None</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </label>
              <button type="submit" className={actionClass} disabled={busy}>Add category</button>
            </form>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="mb-4 text-base font-semibold">Brands</h2>
            <ul className="mb-4 space-y-1">
              {brands.map((brand) => (
                <li key={brand.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 text-sm">
                  <div>
                    <p className="font-semibold">{brand.name}</p>
                    <p className="text-xs text-muted-foreground">{brand.slug} · {brand.productCount} product{brand.productCount === 1 ? "" : "s"}</p>
                  </div>
                  <button type="button" className="text-xs text-accent-foreground" onClick={() => void renameBrand(brand.id, brand.name)}>Rename</button>
                </li>
              ))}
            </ul>
            <form onSubmit={createBrand} className="space-y-3 border-t border-border pt-4">
              <h3 className="text-sm font-semibold">Add brand</h3>
              <label className={labelClass}>Name<input className={fieldClass} value={brandName} required onChange={(e) => { setBrandName(e.target.value); if (!brandSlugTouched) setBrandSlug(slugify(e.target.value)); }} /></label>
              <label className={labelClass}>Slug<input className={fieldClass} value={brandSlug} required onChange={(e) => { setBrandSlugTouched(true); setBrandSlug(e.target.value); }} /></label>
              <button type="submit" className={actionClass} disabled={busy}>Add brand</button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
