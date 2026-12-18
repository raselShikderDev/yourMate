"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Award, ChevronLeft, ChevronRight, FolderTree } from "lucide-react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

const PAGE_SIZE = 10;

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-card-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";
const labelClass = "flex flex-col gap-1 text-sm font-semibold";

type Category = { id: string; name: string; slug: string; description: string | null; parentId: string | null; productCount: number };
type Brand = { id: string; name: string; slug: string; description: string | null; productCount: number };

type Editing = { kind: "category" | "brand"; id: string; name: string } | null;

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

function ListPagination({
  page,
  total,
  label,
  onChange,
}: {
  page: number;
  total: number;
  label: string;
  onChange: (page: number) => void;
}) {
  const pages = pageCount(total);
  if (pages <= 1) return null;
  return (
    <nav aria-label={`${label} pagination`} className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
      <button type="button" className={outlineActionClass} onClick={() => onChange(page - 1)} disabled={page <= 1}>
        <ChevronLeft size={16} aria-hidden="true" />
        Previous
      </button>
      <p className="text-xs text-muted-foreground" aria-live="polite">Page {page} of {pages}</p>
      <button type="button" className={outlineActionClass} onClick={() => onChange(page + 1)} disabled={page >= pages}>
        Next
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // category form (slug is derived from the name — no manual slug input)
  const [catName, setCatName] = useState("");
  const [catParent, setCatParent] = useState("");

  // brand form (slug is derived from the name — no manual slug input)
  const [brandName, setBrandName] = useState("");

  // inline rename editor
  const [editing, setEditing] = useState<Editing>(null);
  const [draftName, setDraftName] = useState("");

  const [busy, setBusy] = useState(false);

  // client-side pagination (1-based); clamped when a list shrinks
  const [catPage, setCatPage] = useState(1);
  const [brandPage, setBrandPage] = useState(1);
  const catPageSafe = Math.min(catPage, pageCount(categories.length));
  const brandPageSafe = Math.min(brandPage, pageCount(brands.length));
  const visibleCategories = categories.slice((catPageSafe - 1) * PAGE_SIZE, catPageSafe * PAGE_SIZE);
  const visibleBrands = brands.slice((brandPageSafe - 1) * PAGE_SIZE, brandPageSafe * PAGE_SIZE);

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

  // keep the page state in step when a list shrinks (e.g. after a delete)
  useEffect(() => {
    setCatPage((current) => Math.min(current, pageCount(categories.length)));
  }, [categories.length]);
  useEffect(() => {
    setBrandPage((current) => Math.min(current, pageCount(brands.length)));
  }, [brands.length]);

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/admin/catalog/categories", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catName.trim(),
          slug: slugify(catName),
          ...(catParent ? { parentId: catParent } : {}),
        }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail ?? "Couldn't create the category.");
      }
      setCatName(""); setCatParent("");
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
        body: JSON.stringify({ name: brandName.trim(), slug: slugify(brandName) }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail ?? "Couldn't create the brand.");
      }
      setBrandName("");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't create the brand.");
    } finally {
      setBusy(false);
    }
  }

  function startRename(kind: "category" | "brand", id: string, name: string) {
    setEditing({ kind, id, name });
    setDraftName(name);
  }

  async function saveRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const name = draftName.trim();
    if (!name || name === editing.name) {
      setEditing(null);
      return;
    }
    setBusy(true); setError("");
    try {
      const url = editing.kind === "category"
        ? `/api/v1/admin/catalog/categories/${editing.id}`
        : `/api/v1/admin/catalog/brands/${editing.id}`;
      const label = editing.kind === "category" ? "category" : "brand";
      const response = await fetch(url, {
        method: "PATCH", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug: slugify(name) }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail ?? `Couldn't rename the ${label}.`);
      }
      setEditing(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't rename the item.");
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
        <>
          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold">Quick add</h2>
              <p className="mt-1 text-sm text-muted-foreground">Slugs are generated from the name, so you only need to type a label.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <form onSubmit={createCategory} className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4">
                <div className="flex items-center gap-2">
                  <span className="grid size-9 place-items-center rounded-full bg-accent text-accent-foreground" aria-hidden="true">
                    <FolderTree size={17} />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">Add category</h3>
                    <p className="text-xs text-muted-foreground">Group products; can nest under a parent.</p>
                  </div>
                </div>
                <label className={labelClass}>Name<input className={fieldClass} value={catName} required onChange={(e) => setCatName(e.target.value)} /></label>
                {catName.trim() && (
                  <p className="text-xs text-muted-foreground">Slug: <code className="rounded bg-accent px-1.5 py-0.5 font-mono text-xs text-accent-foreground">{slugify(catName)}</code></p>
                )}
                <label className={labelClass}>Parent (optional)
                  <select className={fieldClass} value={catParent} onChange={(e) => setCatParent(e.target.value)}>
                    <option value="">None</option>
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </label>
                <button type="submit" className={`${actionClass} mt-auto w-full`} disabled={busy}>Add category</button>
              </form>

              <form onSubmit={createBrand} className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4">
                <div className="flex items-center gap-2">
                  <span className="grid size-9 place-items-center rounded-full bg-accent text-accent-foreground" aria-hidden="true">
                    <Award size={17} />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">Add brand</h3>
                    <p className="text-xs text-muted-foreground">Manufacturer or label shown on products.</p>
                  </div>
                </div>
                <label className={labelClass}>Name<input className={fieldClass} value={brandName} required onChange={(e) => setBrandName(e.target.value)} /></label>
                {brandName.trim() && (
                  <p className="text-xs text-muted-foreground">Slug: <code className="rounded bg-accent px-1.5 py-0.5 font-mono text-xs text-accent-foreground">{slugify(brandName)}</code></p>
                )}
                <button type="submit" className={`${actionClass} mt-auto w-full`} disabled={busy}>Add brand</button>
              </form>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-4 text-base font-semibold">Categories</h2>
              <ul className="space-y-1">
                {visibleCategories.map((category) => (
                  <li key={category.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 text-sm">
                    {editing?.kind === "category" && editing.id === category.id ? (
                      <form onSubmit={saveRename} className="flex w-full items-center gap-2">
                        <input
                          className={fieldClass}
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          autoFocus
                          required
                          aria-label="Rename category"
                        />
                        <button type="submit" className={outlineActionClass} disabled={busy}>Save</button>
                        <button type="button" className={outlineActionClass} onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
                      </form>
                    ) : (
                      <>
                        <div>
                          <p className="font-semibold">{category.name}</p>
                          <p className="text-xs text-muted-foreground">{category.slug} · {category.productCount} product{category.productCount === 1 ? "" : "s"}</p>
                        </div>
                        <button type="button" className="text-xs text-accent-foreground" onClick={() => startRename("category", category.id, category.name)}>Rename</button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
              <ListPagination page={catPageSafe} total={categories.length} label="Categories" onChange={(page) => { setCatPage(page); setEditing(null); }} />
            </section>

            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="mb-4 text-base font-semibold">Brands</h2>
              <ul className="space-y-1">
                {visibleBrands.map((brand) => (
                  <li key={brand.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 text-sm">
                    {editing?.kind === "brand" && editing.id === brand.id ? (
                      <form onSubmit={saveRename} className="flex w-full items-center gap-2">
                        <input
                          className={fieldClass}
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          autoFocus
                          required
                          aria-label="Rename brand"
                        />
                        <button type="submit" className={outlineActionClass} disabled={busy}>Save</button>
                        <button type="button" className={outlineActionClass} onClick={() => setEditing(null)} disabled={busy}>Cancel</button>
                      </form>
                    ) : (
                      <>
                        <div>
                          <p className="font-semibold">{brand.name}</p>
                          <p className="text-xs text-muted-foreground">{brand.slug} · {brand.productCount} product{brand.productCount === 1 ? "" : "s"}</p>
                        </div>
                        <button type="button" className="text-xs text-accent-foreground" onClick={() => startRename("brand", brand.id, brand.name)}>Rename</button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
              <ListPagination page={brandPageSafe} total={brands.length} label="Brands" onChange={(page) => { setBrandPage(page); setEditing(null); }} />
            </section>
          </div>
        </>
      )}
    </>
  );
}
