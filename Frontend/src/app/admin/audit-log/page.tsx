"use client";

import { useEffect, useState, type FormEvent } from "react";
import { outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { listAuditLog } from "@/features/people/api";
import type { AuditEntryDto } from "@/features/people/types";

function readableTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export default function AdminAuditLogPage() {
  const [items, setItems] = useState<AuditEntryDto[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const pageSize = 50;

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await listAuditLog({ page, pageSize, ...(action.trim() ? { action: action.trim() } : {}) });
      setItems(data.items);
      setTotal(data.total);
    } catch {
      setError("Couldn't load the audit log.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [page]);

  function applyFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    void load();
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <PageHeader
        eyebrow="yourMate / security"
        title="Audit log"
        description="An immutable trail of every privileged action: who, what, and when."
      />

      <div className="mb-5">
        <form onSubmit={applyFilter} role="search" className="flex min-w-0 gap-2 sm:max-w-md">
          <label htmlFor="audit-action" className="sr-only">Filter by action</label>
          <input
            id="audit-action" type="search" value={action}
            onChange={(event) => setAction(event.target.value)} placeholder="Filter by action, e.g. people.role"
            className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-card-foreground"
          />
          <button type="submit" className={outlineActionClass}>Filter</button>
        </form>
      </div>

      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

      {loading && items.length === 0 ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">Loading audit log</span>
          {Array.from({ length: 8 }, (_, index) => <Skeleton key={index} className="h-12" />)}
        </div>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No matching audit entries.</p>
      ) : (
        <>
          <section aria-label="Audit entries" aria-busy={loading} className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground">
            <div className="border-b border-border px-4 py-3 text-xs font-semibold text-muted-foreground sm:px-5">
              {total} {total === 1 ? "entry" : "entries"}
            </div>
            <ul className="divide-y divide-border">
              {items.map((entry) => (
                <li key={entry.id} className="px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-xs font-semibold">{entry.action}</p>
                    <time className="text-xs text-muted-foreground">{readableTime(entry.createdAt)}</time>
                  </div>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    {entry.userEmail ?? "system"} · {entry.entityType}
                    {entry.entityId ? ` (${entry.entityId.slice(0, 8)}…)` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <nav aria-label="Audit pages" className="mt-5 flex items-center justify-between gap-3">
            <button type="button" className={outlineActionClass} disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-sm text-muted-foreground">Page {page} of {pageCount}</span>
            <button type="button" className={outlineActionClass} disabled={page >= pageCount || loading} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        </>
      )}
    </>
  );
}
