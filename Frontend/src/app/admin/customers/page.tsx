"use client";

import { Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ConfirmModal } from "@/components/shared/confirmation-modal";
import { EmptyState, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { listCustomers, updateUserStatus } from "@/features/people/api";
import type { AdminUserDto } from "@/features/people/types";

function readableDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(iso));
}

export default function AdminCustomersPage() {
  const [items, setItems] = useState<AdminUserDto[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingUser, setPendingUser] = useState<AdminUserDto | null>(null);
  const pageSize = 20;

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await listCustomers({ page, pageSize, ...(search.trim() ? { q: search.trim() } : {}) });
      setItems(data.items);
      setTotal(data.total);
    } catch (cause) {
      const detail =
        typeof cause === "object" && cause !== null && "detail" in cause && typeof (cause as { detail: unknown }).detail === "string"
          ? (cause as { detail: string }).detail
          : "Couldn't load customers.";
      setError(detail);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [page]);

  async function doToggleSuspend() {
    if (!pendingUser) return;
    const user = pendingUser;
    const next = !user.suspended;
    setBusyId(user.id);
    setError("");
    try {
      const updated = await updateUserStatus(user.id, { suspended: next });
      setItems((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
    } catch (cause) {
      const detail =
        typeof cause === "object" && cause !== null && "detail" in cause && typeof (cause as { detail: unknown }).detail === "string"
          ? (cause as { detail: string }).detail
          : "Couldn't update this customer.";
      setError(detail);
    } finally {
      setBusyId(null);
      setPendingUser(null);
    }
  }

  async function toggleSuspend(user: AdminUserDto) {
    setPendingUser(user);
  }

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    void load();
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <PageHeader
        eyebrow="yourMate / people"
        title="Customers"
        description="Look up customer accounts and suspend or reinstate them."
      />

      <div className="mb-5">
        <form onSubmit={applySearch} role="search" className="flex min-w-0 gap-2 sm:max-w-md">
          <label htmlFor="admin-customer-search" className="sr-only">Search customers</label>
          <div className="relative min-w-0 flex-1">
            <Search size={17} aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
            <input
              id="admin-customer-search" type="search" value={search}
              onChange={(event) => setSearch(event.target.value)} placeholder="Email or name"
              className="min-h-11 w-full rounded-xl border border-border bg-card pr-3 pl-10 text-sm text-card-foreground"
            />
          </div>
          <button type="submit" className={outlineActionClass}>Search</button>
        </form>
      </div>

      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

      {loading && items.length === 0 ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">Loading customers</span>
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-16" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState title="No customers found" description="Try a different search."
          action={<button type="button" className={outlineActionClass} onClick={() => { setSearch(""); setPage(1); void load(); }}>Clear search</button>}
        />
      ) : (
        <>
          <section aria-label="Customers" aria-busy={loading} className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground">
            <div className="border-b border-border px-4 py-3 text-xs font-semibold text-muted-foreground sm:px-5">
              {total} {total === 1 ? "customer" : "customers"}
            </div>
            <ul className="divide-y divide-border">
              {items.map((user) => (
                <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{user.firstName} {user.lastName}</p>
                    <p className="break-all text-xs text-muted-foreground">{user.email} · joined {readableDate(user.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={user.suspended ? "negative" : "positive"}>
                      {user.suspended ? "Suspended" : "Active"}
                    </StatusBadge>
                    <button
                      type="button"
                      className={outlineActionClass}
                      onClick={() => void toggleSuspend(user)}
                      disabled={busyId === user.id}
                    >
                      {busyId === user.id ? "Working…" : user.suspended ? "Reinstate" : "Suspend"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <nav aria-label="Customer pages" className="mt-5 flex items-center justify-between gap-3">
            <button type="button" className={outlineActionClass} disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-sm text-muted-foreground">Page {page} of {pageCount}</span>
            <button type="button" className={outlineActionClass} disabled={page >= pageCount || loading} onClick={() => setPage(page + 1)}>Next</button>
          </nav>

          <ConfirmModal
            open={!!pendingUser}
            tone="destructive"
            title={pendingUser ? `${pendingUser.suspended ? "Unblock" : "Block"} ${pendingUser.email}?` : ""}
            description={pendingUser ? (pendingUser.suspended
              ? "This customer can act again."
              : "This customer can still sign in but cannot perform any actions.") : ""}
            confirmLabel={pendingUser ? (pendingUser.suspended ? "Unblock" : "Block") : ""}
            loading={!!busyId && busyId === pendingUser?.id}
            onClose={() => setPendingUser(null)}
            onConfirm={doToggleSuspend}
          />
        </>
      )}
    </>
  );
}
