"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { listBrands, listCategories } from "@/features/adminCatalog/api";
import { apiFieldErrors, groupFieldErrors, stripBodyPrefix, type GroupedFieldErrors } from "@/lib/validation/field-errors";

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

/** Strip the backend's `body.`/`variants.N.` prefixes so errors land on the right field. */
function groupServerErrors(error: unknown): GroupedFieldErrors {
  const grouped = groupFieldErrors(apiFieldErrors(error));
  const byField: Record<string, string> = {};
  for (const [key, message] of Object.entries(grouped.byField)) byField[stripBodyPrefix(key)] = message;
  return { byField, summary: grouped.summary };
}

/** Key a variant error (e.g. `variants.0.sku`) to its inline slot. */
function variantErrorKey(index: number, field: "sku" | "name" | "price"): string {
  return `variants.${index}.${field}`;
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
  const [errors, setErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });
  const [busy, setBusy] = useState(false);

  const fieldError = (key: string) => errors.byField[key] ?? "";

  useEffect(() => {
    void (async () => {
      const [cats, brs] = await Promise.all([listCategories(), listBrands()]);
      setCategories(cats.items);
      setBrands(brs.items);
      setCategoryId(cats.items[0]?.id ?? "");
      setBrandId(brs.items[0]?.id ?? "");
    })();
  }, []);

  function clearErrors() {
    setErrors({ byField: {}, summary: [] });
  }

  function setFieldErrors(byField: Record<string, string>) {
    setErrors({ byField, summary: Object.values(byField) });
  }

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
    clearErrors();

    const byField: Record<string, string> = {};
    if (!name.trim()) byField.name = "Product name is required.";
    if (!description.trim()) byField.description = "Description is required.";
    if (!categoryId) byField.categoryId = "Please select a category.";
    if (!brandId) byField.brandId = "Please select a brand.";

    const finalSlug = (slugTouched ? slug : slugify(name)).trim();
    if (!finalSlug) byField.slug = "Slug is required.";

    const parsedVariants = variants.map((variant, index) => {
      const cents = Math.round(parseFloat(variant.price) * 100);
      if (Number.isNaN(cents) || cents < 0) byField[variantErrorKey(index, "price")] = "Price must be a non-negative amount.";
      return { sku: variant.sku.trim().toUpperCase(), name: variant.name.trim(), priceCents: cents, isDefault: variant.isDefault };
    });
    variants.forEach((variant, index) => {
      if (!variant.sku.trim()) byField[variantErrorKey(index, "sku")] = "SKU is required.";
      if (!variant.name.trim()) byField[variantErrorKey(index, "name")] = "Variant name is required.";
    });

    if (Object.keys(byField).length > 0) {
      setFieldErrors(byField);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/v1/admin/catalog/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          slug: finalSlug,
          description: description.trim(),
          status,
          categoryId,
          brandId,
          variants: parsedVariants,
        }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        const grouped = groupServerErrors(problem);
        if (grouped.byField && Object.keys(grouped.byField).length) {
          setFieldErrors(grouped.byField);
        } else {
          const detail = typeof problem === "object" && problem !== null && "detail" in problem && typeof problem.detail === "string"
            ? problem.detail
            : "Couldn't create the product.";
          setErrors({ byField: {}, summary: [detail] });
        }
        return;
      }
      const product = await response.json();
      router.push(`/admin/products/${product.id}`);
    } catch (cause) {
      setErrors({ byField: {}, summary: [cause instanceof Error ? cause.message : "Couldn't create the product."] });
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
              <input className={fieldClass} value={name} required aria-invalid={Boolean(fieldError("name"))}
                onChange={(event) => { setName(event.target.value); if (!slugTouched) setSlug(slugify(event.target.value)); }} />
              {fieldError("name") && <span role="alert" className="text-xs font-normal text-destructive">{fieldError("name")}</span>}
            </label>
            <label className={labelClass}>Slug
              <input className={fieldClass} value={slug} required aria-invalid={Boolean(fieldError("slug"))}
                onChange={(event) => { setSlugTouched(true); setSlug(event.target.value); }} />
              {fieldError("slug") && <span role="alert" className="text-xs font-normal text-destructive">{fieldError("slug")}</span>}
            </label>
          </div>
          <label className={labelClass}>Description
            <textarea className={`${fieldClass} min-h-24`} value={description} required aria-invalid={Boolean(fieldError("description"))}
              onChange={(event) => setDescription(event.target.value)} />
            {fieldError("description") && <span role="alert" className="text-xs font-normal text-destructive">{fieldError("description")}</span>}
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className={labelClass}>Status
              <select className={fieldClass} value={status} onChange={(event) => setStatus(event.target.value as "DRAFT" | "ACTIVE")}>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
              </select>
            </label>
            <label className={labelClass}>Category
              <select className={fieldClass} value={categoryId} required aria-invalid={Boolean(fieldError("categoryId"))} onChange={(event) => setCategoryId(event.target.value)}>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
              {fieldError("categoryId") && <span role="alert" className="text-xs font-normal text-destructive">{fieldError("categoryId")}</span>}
            </label>
            <label className={labelClass}>Brand
              <select className={fieldClass} value={brandId} required aria-invalid={Boolean(fieldError("brandId"))} onChange={(event) => setBrandId(event.target.value)}>
                {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
              </select>
              {fieldError("brandId") && <span role="alert" className="text-xs font-normal text-destructive">{fieldError("brandId")}</span>}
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
                <input className={fieldClass} value={variant.sku} required aria-invalid={Boolean(fieldError(variantErrorKey(index, "sku")))}
                  onChange={(event) => updateVariant(index, { sku: event.target.value.toUpperCase() })} />
                {fieldError(variantErrorKey(index, "sku")) && <span role="alert" className="text-xs font-normal text-destructive">{fieldError(variantErrorKey(index, "sku"))}</span>}
              </label>
              <label className={labelClass}>Name
                <input className={fieldClass} value={variant.name} required aria-invalid={Boolean(fieldError(variantErrorKey(index, "name")))}
                  onChange={(event) => updateVariant(index, { name: event.target.value })} />
                {fieldError(variantErrorKey(index, "name")) && <span role="alert" className="text-xs font-normal text-destructive">{fieldError(variantErrorKey(index, "name"))}</span>}
              </label>
              <label className={labelClass}>Price (USD)
                <input type="number" step="0.01" min="0" className={fieldClass} value={variant.price} required aria-invalid={Boolean(fieldError(variantErrorKey(index, "price")))}
                  onChange={(event) => updateVariant(index, { price: event.target.value })} />
                {fieldError(variantErrorKey(index, "price")) && <span role="alert" className="text-xs font-normal text-destructive">{fieldError(variantErrorKey(index, "price"))}</span>}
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

        {errors.summary.length > 0 && (
          <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive">
            {errors.summary.map((message) => <li key={message}>{message}</li>)}
          </ul>
        )}

        <button type="submit" className={actionClass} disabled={busy}>
          {busy ? "Creating…" : "Create product"}
        </button>
      </form>
    </>
  );
}
