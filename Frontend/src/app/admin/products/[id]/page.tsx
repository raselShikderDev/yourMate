"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmModal, ReasonModal } from "@/components/shared/confirmation-modal";
import { apiFieldErrors, groupFieldErrors, stripBodyPrefix, type GroupedFieldErrors } from "@/lib/validation/field-errors";
import { formatMoney } from "@/lib/money";

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-card-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";
const labelClass = "flex flex-col gap-1 text-sm font-semibold";

type Warehouse = { id: string; code: string; name: string };
type Movement = { id: string; quantity: number; type: string; reason: string | null; createdAt: string };

function problemDetail(text: string): string {
  try {
    const parsed = JSON.parse(text) as { detail?: string };
    if (parsed.detail) return parsed.detail;
  } catch {
    // fall through to the raw text
  }
  return text || "That action could not be completed.";
}

/** Strip the backend's `body.` prefix so server errors land on the right field. */
function groupServerErrors(error: unknown): GroupedFieldErrors {
  const grouped = groupFieldErrors(apiFieldErrors(error));
  const byField: Record<string, string> = {};
  for (const [key, message] of Object.entries(grouped.byField)) byField[stripBodyPrefix(key)] = message;
  return { byField, summary: grouped.summary };
}

export default function AdminProductDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [product, setProduct] = useState<{
    id: string; name: string; slug: string; description: string;
    status: "DRAFT" | "ACTIVE" | "ARCHIVED"; categoryName: string; brandName: string;
    onHand: number; variants: { id: string; sku: string; name: string; priceCents: number; isDefault: boolean; available: number }[];
  } | null>(null);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  // edit form state
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "ACTIVE" | "ARCHIVED">("DRAFT");
  const [editErrors, setEditErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });

  // offer form state
  const [offerPercent, setOfferPercent] = useState("");
  const [offerLabel, setOfferLabel] = useState("");
  const [offerEndsAt, setOfferEndsAt] = useState("");
  const [offerErrors, setOfferErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });
  const [offerSaveOpen, setOfferSaveOpen] = useState(false);

  // new variant form state
  const [newSku, setNewSku] = useState("");
  const [newVariantName, setNewVariantName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [variantErrors, setVariantErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });

  // inventory adjust state
  const [adjustVariantId, setAdjustVariantId] = useState("");
  const [adjustWarehouseId, setAdjustWarehouseId] = useState("");
  const [adjustDelta, setAdjustDelta] = useState("");
  const [inventoryErrors, setInventoryErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });
  const [movements, setMovements] = useState<Movement[]>([]);

  // confirmation modal state
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);

  async function apiFetch(url: string, options: RequestInit = {}) {
    const response = await fetch(url, { credentials: "include", ...options });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(problemDetail(text));
    }
    return response.json();
  }

  async function loadProduct() {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch(`/api/v1/admin/catalog/products/${id}`);
      setProduct(data);
      setName(data.name);
      setSlug(data.slug);
      setDescription(data.description);
      setStatus(data.status);
      setOfferPercent(data.offerPercent !== null ? String(data.offerPercent) : "");
      setOfferLabel(data.offerLabel ?? "");
      setOfferEndsAt(data.offerEndsAt ? data.offerEndsAt.slice(0, 16) : "");
      setAdjustVariantId((current) => current || data.variants[0]?.id || "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't load this product.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProduct();
    void apiFetch("/api/v1/admin/catalog/warehouses").then((data) => {
      setWarehouses(data.items);
      setAdjustWarehouseId((current) => current || data.items[0]?.id || "");
    }).catch(() => setWarehouses([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!adjustVariantId) { setMovements([]); return; }
    void apiFetch(`/api/v1/admin/catalog/variants/${adjustVariantId}/movements`)
      .then((data) => setMovements(data.items))
      .catch(() => setMovements([]));
  }, [adjustVariantId]);

  async function saveEdits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    setEditErrors({ byField: {}, summary: [] });
    const byField: Record<string, string> = {};
    if (!name.trim()) byField.name = "Product name is required.";
    if (!slug.trim()) byField.slug = "Slug is required.";
    if (!description.trim()) byField.description = "Description is required.";
    if (Object.keys(byField).length) {
      setEditErrors({ byField, summary: Object.values(byField) });
      setBusy(false);
      return;
    }
    try {
      const updated = await apiFetch(`/api/v1/admin/catalog/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), slug: slug.trim(), description: description.trim(), status }),
      });
      setProduct(updated);
      setNotice("Product updated.");
    } catch (cause) {
      const grouped = groupServerErrors(cause);
      if (grouped.byField && Object.keys(grouped.byField).length) {
        setEditErrors(grouped);
      } else {
        setEditErrors({ byField: {}, summary: [cause instanceof Error ? cause.message : "Couldn't update the product."] });
      }
    } finally {
      setBusy(false);
    }
  }

  /** Validate the offer form; if valid, open the confirm modal. */
  function requestOfferSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOfferErrors({ byField: {}, summary: [] });
    const byField: Record<string, string> = {};
    if (offerPercent.trim() !== "") {
      const percent = Number(offerPercent);
      if (Number.isNaN(percent) || !Number.isInteger(percent) || percent < 0 || percent > 90) {
        byField.offerPercent = "Percent must be an integer between 0 and 90.";
      }
    }
    if (Object.keys(byField).length) {
      setOfferErrors({ byField, summary: Object.values(byField) });
      return;
    }
    setOfferSaveOpen(true);
  }

  async function saveOffer() {
    setOfferSaveOpen(false);
    setBusy(true); setError(""); setNotice("");
    setOfferErrors({ byField: {}, summary: [] });
    const percent = offerPercent.trim() === "" ? null : Number(offerPercent);
    const label = offerLabel.trim() === "" ? null : offerLabel;
    const endsAt = offerEndsAt.trim() === "" ? null : new Date(offerEndsAt).toISOString();
    try {
      const updated = await apiFetch(`/api/v1/admin/catalog/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerPercent: percent, offerLabel: label, offerEndsAt: endsAt }),
      });
      setProduct(updated);
      setOfferPercent(updated.offerPercent !== null ? String(updated.offerPercent) : "");
      setOfferLabel(updated.offerLabel ?? "");
      setOfferEndsAt(updated.offerEndsAt ? updated.offerEndsAt.slice(0, 16) : "");
      setNotice(percent === null ? "Offer cleared." : "Offer saved.");
    } catch (cause) {
      const grouped = groupServerErrors(cause);
      if (grouped.byField && Object.keys(grouped.byField).length) {
        setOfferErrors(grouped);
      } else {
        setOfferErrors({ byField: {}, summary: [cause instanceof Error ? cause.message : "Couldn't save the offer."] });
      }
    } finally {
      setBusy(false);
    }
  }

  async function addVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    setVariantErrors({ byField: {}, summary: [] });
    const byField: Record<string, string> = {};
    if (!newSku.trim()) byField.sku = "SKU is required.";
    if (!newVariantName.trim()) byField.name = "Variant name is required.";
    const cents = Math.round(parseFloat(newPrice) * 100);
    if (Number.isNaN(cents) || cents < 0) byField.price = "Price must be a non-negative amount.";
    if (Object.keys(byField).length) {
      setVariantErrors({ byField, summary: Object.values(byField) });
      setBusy(false);
      return;
    }
    try {
      await apiFetch(`/api/v1/admin/catalog/products/${id}/variants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sku: newSku.trim().toUpperCase(), name: newVariantName.trim(), priceCents: cents, isDefault: false }),
      });
      setNewSku(""); setNewVariantName(""); setNewPrice("");
      await loadProduct();
      setNotice("Variant added.");
    } catch (cause) {
      const grouped = groupServerErrors(cause);
      if (grouped.byField && Object.keys(grouped.byField).length) {
        setVariantErrors(grouped);
      } else {
        setVariantErrors({ byField: {}, summary: [cause instanceof Error ? cause.message : "Couldn't add the variant."] });
      }
    } finally {
      setBusy(false);
    }
  }

  async function adjustStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInventoryErrors({ byField: {}, summary: [] });
    const byField: Record<string, string> = {};
    const delta = parseInt(adjustDelta, 10);
    if (Number.isNaN(delta) || delta === 0) byField.delta = "Enter a non-zero adjustment.";
    if (Object.keys(byField).length) {
      setInventoryErrors({ byField, summary: Object.values(byField) });
      return;
    }
    // Valid delta: open the reason modal (reason is mandatory and validated there).
    setAdjustOpen(true);
  }

  async function submitAdjustment(reason: string) {
    setAdjustOpen(false);
    setBusy(true); setError(""); setNotice("");
    setInventoryErrors({ byField: {}, summary: [] });
    const delta = parseInt(adjustDelta, 10);
    try {
      await apiFetch("/api/v1/admin/catalog/inventory/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variantId: adjustVariantId, warehouseId: adjustWarehouseId, delta, reason }),
      });
      setAdjustDelta("");
      await loadProduct();
      const data = await apiFetch(`/api/v1/admin/catalog/variants/${adjustVariantId}/movements`);
      setMovements(data.items);
      setNotice("Inventory adjusted.");
    } catch (cause) {
      const grouped = groupServerErrors(cause);
      if (grouped.byField && Object.keys(grouped.byField).length) {
        setInventoryErrors(grouped);
      } else {
        setInventoryErrors({ byField: {}, summary: [cause instanceof Error ? cause.message : "Couldn't adjust inventory."] });
      }
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    setArchiveOpen(false);
    setBusy(true); setError(""); setNotice("");
    try {
      const updated = await apiFetch(`/api/v1/admin/catalog/products/${id}/archive`, { method: "POST" });
      setProduct(updated);
      setStatus("ARCHIVED");
      setNotice("Product archived.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't archive the product.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div role="status" className="space-y-3">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  if (error && !product) {
    return (
      <div>
        <Link href="/admin/products" className={outlineActionClass}><ArrowLeft size={16} aria-hidden="true" /> Back to products</Link>
        <p role="alert" className="mt-5 text-sm text-destructive">{error}</p>
      </div>
    );
  }

  if (!product) return null;

  return (
    <>
      <Link href="/admin/products" className={`${outlineActionClass} mb-5`}><ArrowLeft size={16} aria-hidden="true" /> Back to products</Link>

      <PageHeader
        eyebrow="yourMate / catalog"
        title={product.name}
        description={`${product.brandName} · ${product.categoryName} · ${product.onHand} in stock`}
        action={<StatusBadge tone={product.status === "ACTIVE" ? "positive" : product.status === "DRAFT" ? "accent" : "neutral"}>{product.status.toLowerCase()}</StatusBadge>}
      />

      {notice && <p role="status" className="mb-4 rounded-xl border border-border bg-card p-3 text-sm">{notice}</p>}
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-4 text-base font-semibold">Edit product</h2>
          <form onSubmit={saveEdits} noValidate className="space-y-3">
            <label className={labelClass}>Name<input className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} required aria-invalid={Boolean(editErrors.byField.name)} />{editErrors.byField.name && <span role="alert" className="text-xs font-normal text-destructive">{editErrors.byField.name}</span>}</label>
            <label className={labelClass}>Slug<input className={fieldClass} value={slug} onChange={(e) => setSlug(e.target.value)} required aria-invalid={Boolean(editErrors.byField.slug)} />{editErrors.byField.slug && <span role="alert" className="text-xs font-normal text-destructive">{editErrors.byField.slug}</span>}</label>
            <label className={labelClass}>Description<textarea className={`${fieldClass} min-h-20`} value={description} onChange={(e) => setDescription(e.target.value)} required aria-invalid={Boolean(editErrors.byField.description)} />{editErrors.byField.description && <span role="alert" className="text-xs font-normal text-destructive">{editErrors.byField.description}</span>}</label>
            <label className={labelClass}>Status
              <select className={fieldClass} value={status} onChange={(e) => setStatus(e.target.value as "DRAFT" | "ACTIVE" | "ARCHIVED")}>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </label>
            {editErrors.summary.length > 0 && (
              <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive">
                {editErrors.summary.map((message) => <li key={message}>{message}</li>)}
              </ul>
            )}
            <button type="submit" className={actionClass} disabled={busy}>Save changes</button>
          </form>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-4 text-base font-semibold">Variants</h2>
          <ul className="space-y-2">
            {product.variants.map((variant) => (
              <li key={variant.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
                <div>
                  <p className="font-mono text-sm font-semibold">{variant.sku}</p>
                  <p className="text-xs text-muted-foreground">{variant.name} · {formatMoney(variant.priceCents)} · {variant.available} available</p>
                </div>
                {variant.isDefault && <StatusBadge tone="accent">Default</StatusBadge>}
              </li>
            ))}
          </ul>

          <form onSubmit={addVariant} noValidate className="mt-4 space-y-3 border-t border-border pt-4">
            <h3 className="text-sm font-semibold">Add variant</h3>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="flex flex-col gap-1"><input className={fieldClass} placeholder="SKU" value={newSku} onChange={(e) => setNewSku(e.target.value.toUpperCase())} required aria-invalid={Boolean(variantErrors.byField.sku)} />{variantErrors.byField.sku && <span role="alert" className="text-xs font-normal text-destructive">{variantErrors.byField.sku}</span>}</div>
              <div className="flex flex-col gap-1"><input className={fieldClass} placeholder="Name" value={newVariantName} onChange={(e) => setNewVariantName(e.target.value)} required aria-invalid={Boolean(variantErrors.byField.name)} />{variantErrors.byField.name && <span role="alert" className="text-xs font-normal text-destructive">{variantErrors.byField.name}</span>}</div>
              <div className="flex flex-col gap-1"><input className={fieldClass} placeholder="Price" type="number" step="0.01" min="0" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} required aria-invalid={Boolean(variantErrors.byField.price)} />{variantErrors.byField.price && <span role="alert" className="text-xs font-normal text-destructive">{variantErrors.byField.price}</span>}</div>
            </div>
            {variantErrors.summary.length > 0 && (
              <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive">
                {variantErrors.summary.map((message) => <li key={message}>{message}</li>)}
              </ul>
            )}
            <button type="submit" className={outlineActionClass} disabled={busy}>Add variant</button>
          </form>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 text-base font-semibold">Offer</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Set a discount for this product. If percent is empty, the product is not offered. The public offers page shows only products with an offer.
        </p>
        <form onSubmit={requestOfferSave} noValidate className="grid gap-3 sm:grid-cols-3">
          <label className={labelClass}>Discount percent
            <input className={fieldClass} type="number" min="0" max="90" step="1" placeholder="e.g. 20 (0-90)" value={offerPercent} onChange={(e) => setOfferPercent(e.target.value)} aria-invalid={Boolean(offerErrors.byField.offerPercent)} />
            {offerErrors.byField.offerPercent && <span role="alert" className="text-xs font-normal text-destructive">{offerErrors.byField.offerPercent}</span>}
          </label>
          <label className={labelClass}>Label
            <select className={fieldClass} value={offerLabel} onChange={(e) => setOfferLabel(e.target.value)}>
              <option value="">No label</option>
              <option value="Flash deal">Flash deal</option>
              <option value="Clearance">Clearance</option>
              <option value="Bundle">Bundle</option>
            </select>
          </label>
          <label className={labelClass}>Ends at
            <input className={fieldClass} type="datetime-local" value={offerEndsAt} onChange={(e) => setOfferEndsAt(e.target.value)} />
          </label>
          {offerErrors.summary.length > 0 && (
            <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive sm:col-span-3">
              {offerErrors.summary.map((message) => <li key={message}>{message}</li>)}
            </ul>
          )}
          <div className="sm:col-span-3"><button type="submit" className={outlineActionClass} disabled={busy}>Save offer</button></div>
        </form>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 text-base font-semibold">Inventory</h2>
        <form onSubmit={adjustStock} noValidate className="grid gap-3 sm:grid-cols-3">
          <label className={labelClass}>Variant
            <select className={fieldClass} value={adjustVariantId} onChange={(e) => setAdjustVariantId(e.target.value)}>
              {product.variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.sku}</option>)}
            </select>
          </label>
          <label className={labelClass}>Warehouse
            <select className={fieldClass} value={adjustWarehouseId} onChange={(e) => setAdjustWarehouseId(e.target.value)}>
              {warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.code}</option>)}
            </select>
          </label>
          <label className={labelClass}>Adjustment
            <input className={fieldClass} type="number" placeholder="+5 / -2" value={adjustDelta} onChange={(e) => setAdjustDelta(e.target.value)} required aria-invalid={Boolean(inventoryErrors.byField.delta)} />
            {inventoryErrors.byField.delta && <span role="alert" className="text-xs font-normal text-destructive">{inventoryErrors.byField.delta}</span>}
          </label>
          {inventoryErrors.summary.length > 0 && (
            <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive sm:col-span-3">
              {inventoryErrors.summary.map((message) => <li key={message}>{message}</li>)}
            </ul>
          )}
          <div className="sm:col-span-3"><button type="submit" className={actionClass} disabled={busy}>Adjust stock</button></div>
        </form>

        {movements.length > 0 && (
          <div className="mt-4 border-t border-border pt-4">
            <h3 className="mb-2 text-sm font-semibold">Recent movements</h3>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {movements.slice(0, 10).map((movement) => (
                <li key={movement.id} className="flex justify-between">
                  <span>{movement.type} {movement.quantity > 0 ? "+" : ""}{movement.quantity}</span>
                  <span>{movement.reason} · {new Date(movement.createdAt).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {product.status !== "ARCHIVED" && (
        <section className="mt-6 rounded-2xl border border-destructive/40 bg-card p-5">
          <h2 className="text-base font-semibold text-destructive">Danger zone</h2>
          <p className="mt-1 text-sm text-muted-foreground">Archiving hides the product from the storefront but keeps order history valid.</p>
          <button type="button" onClick={() => setArchiveOpen(true)} className={`${outlineActionClass} mt-3 text-destructive`} disabled={busy}>Archive product</button>
        </section>
      )}

      <ConfirmModal
        open={offerSaveOpen}
        onClose={() => setOfferSaveOpen(false)}
        onConfirm={() => void saveOffer()}
        title="Save this offer?"
        description="The discount will be applied to this product on the public offers page."
        confirmLabel="Save offer"
        loading={busy}
      />

      <ConfirmModal
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        onConfirm={() => void archive()}
        title="Archive this product?"
        description="It will be hidden from the storefront but keeps order history valid."
        confirmLabel="Archive product"
        tone="destructive"
        loading={busy}
      />

      <ReasonModal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        onConfirm={(reason) => void submitAdjustment(reason)}
        title="Adjust stock"
        description="A reason is required for every inventory adjustment."
        confirmLabel="Adjust stock"
        loading={busy}
        reasonLabel="Reason"
        reasonPlaceholder="Why is this stock being adjusted?"
      />
    </>
  );
}
