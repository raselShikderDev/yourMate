"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { listBrands, listCategories } from "@/features/adminCatalog/api";

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-card-foreground outline-none transition focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";
const labelClass = "flex flex-col gap-1 text-sm font-semibold";

type VariantDraft = {
  sku: string;
  name: string;
  price: string;
  isDefault: boolean;
};

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export default function NewProductPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "ACTIVE">("DRAFT");
  const [categoryId, setCategoryId] = useState("");
  const [brandId, setBrandId] = useState("");
  const [variants, setVariants] = useState<VariantDraft[]>([
    { sku: "", name: "Default", price: "", isDefault: true },
  ]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const [cats, brs] = await Promise.all([listCategories(), listBrands()]);
      setCategories(cats.items);
      setBrands(brs.items);
      setCategoryId(cats.items[0]?.id ?? "");
      setBrandId(brs.items[0]?.id ?? "");
    })();
  }, []);

  function addVariant() {
    setVariants((previous) => [
      ...previous,
      { sku: "", name: "", price: "", isDefault: false },
    ]);
  }

  function updateVariant(index: number, patch: Partial<VariantDraft>) {
    setVariants((previous) =>
      previous.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)),
    );
  }

  function removeVariant(index: number) {
    setVariants((previous) =>
      previous.length > 1 ? previous.filter((_, i) => i !== index) : previous,
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const parsedVariants = variants.map((variant) => {
      const cents = Math.round(parseFloat(variant.price) * 100);
      if (Number.isNaN(cents) || cents < 0) throw new Error("Variant price must be a non-negative amount.");
      return { sku: variant.sku.trim().toUpperCase(), name: variant.name.trim(), priceCents: cents, isDefault: variant.isDefault };
    });
    if (!categoryId || !brandId) throw new Error("Choose a category and a brand.");
    if (parsedVariants.some((variant) => !variant.sku || !variant.name)) {
      throw new Error("Every variant needs a SKU and a name.");
    }
    setBusy(true);
    try {
      const response = await fetch("/api/v1/admin/catalog/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          slug: (slugTouched ? slug : slugify(name)).trim(),
          description: description.trim(),
          status,
          categoryId,
          brandId,
          variants: parsedVariants,
        }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail ?? "Couldn't create the product.");
      }
      const product = await response.json();
      router.push(`/admin/products/${product.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't create the product.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link href="/admin/products" className={`${outlineActionClass} mb-5`}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to products
      </Link>

      <PageHeader eyebrow="yourMate / catalog" title="New product" description="Add a product with one or more variants." />

      <form onSubmit={submit} noValidate className="space-y-6">
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>Name
              <input className={fieldClass} value={name} required
                onChange={(event) => { setName(event.target.value); if (!slugTouched) setSlug(slugify(event.target.value)); }} />
            </label>
            <label className={labelClass}>Slug
              <input className={fieldClass} value={slug} required
                onChange={(event) => { setSlugTouched(true); setSlug(event.target.value); }} />
            </label>
          </div>
          <label className={labelClass}>Description
            <textarea className={`${fieldClass} min-h-24`} value={description} required
              onChange={(event) => setDescription(event.target.value)} />
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className={labelClass}>Status
              <select className={fieldClass} value={status} onChange={(event) => setStatus(event.target.value as "DRAFT" | "ACTIVE")}>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
              </select>
            </label>
            <label className={labelClass}>Category
              <select className={fieldClass} value={categoryId} required onChange={(event) => setCategoryId(event.target.value)}>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className={labelClass}>Brand
              <select className={fieldClass} value={brandId} required onChange={(event) => setBrandId(event.target.value)}>
                {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
              </select>
            </label>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Variants</h2>
            <button type="button" className={outlineActionClass} onClick={addVariant}>Add variant</button>
          </div>
          {variants.map((variant, index) => (
            <div key={index} className="grid gap-3 rounded-xl border border-border bg-background p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
              <label className={labelClass}>SKU
                <input className={fieldClass} value={variant.sku} required
                  onChange={(event) => updateVariant(index, { sku: event.target.value.toUpperCase() })} />
              </label>
              <label className={labelClass}>Name
                <input className={fieldClass} value={variant.name} required
                  onChange={(event) => updateVariant(index, { name: event.target.value })} />
              </label>
              <label className={labelClass}>Price (USD)
                <input type="number" step="0.01" min="0" className={fieldClass} value={variant.price} required
                  onChange={(event) => updateVariant(index, { price: event.target.value })} />
              </label>
              <div className="flex items-end gap-2">
                <label className="flex items-center gap-2 text-sm">
                  <input type="radio" name="default-variant" checked={variant.isDefault}
                    onChange={() => setVariants((previous) => previous.map((v, i) => ({ ...v, isDefault: i === index })))} />
                  Default
                </label>
                {variants.length > 1 && (
                  <button type="button" className="text-sm text-destructive" onClick={() => removeVariant(index)}>Remove</button>
                )}
              </div>
            </div>
          ))}
        </section>

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        <button type="submit" className={actionClass} disabled={busy}>
          {busy ? "Creating…" : "Create product"}
        </button>
      </form>
    </>
  );
}
