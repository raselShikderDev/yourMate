"use client";

import { Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { EmptyState, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { loadTickets } from "@/features/adminTickets/slice";
import type { AdminTicketQuery, AdminTicketStatus } from "@/features/adminTickets/types";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

const STATUSES: AdminTicketStatus[] = ["open", "in_progress", "resolved", "closed"];

function readableStatus(value: AdminTicketStatus): string {
  return value.replace("_", " ");
}

function statusTone(value: AdminTicketStatus) {
  return value === "resolved" || value === "closed"
    ? ("positive" as const)
    : value === "in_progress"
      ? ("accent" as const)
      : ("warning" as const);
}

export default function AdminTicketsPage() {
  const dispatch = useAppDispatch();
  const { data, status, error } = useAppSelector((state) => state.adminTickets.list);
  const [query, setQuery] = useState<AdminTicketQuery>({ page: 1, pageSize: 20 });
  const [search, setSearch] = useState("");

  useEffect(() => {
    void dispatch(loadTickets(query));
  }, [dispatch, query]);

  // Subject search is applied client-side (the list endpoint filters by status
  // only), so submitting the form simply keeps the current query on page 1.
  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery((previous) => ({ ...previous, page: 1 }));
  }

  const page = data?.page ?? query.page ?? 1;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  // Subject filter is applied client-side: the list endpoint has no subject search.
  const items = data
    ? data.items.filter((ticket) =>
        search.trim()
          ? ticket.subject.toLowerCase().includes(search.trim().toLowerCase())
          : true,
      )
    : [];

  return (
    <>
      <PageHeader
        eyebrow="yourMate / support"
        title="Tickets"
        description="Read every customer thread, reply, and move tickets through their lifecycle."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <form onSubmit={applySearch} role="search" className="flex min-w-0 gap-2">
          <label htmlFor="admin-ticket-search" className="sr-only">
            Search ticket subjects
          </label>
          <div className="relative min-w-0 flex-1">
            <Search size={17} aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
            <input
              id="admin-ticket-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search subjects"
              className="min-h-11 w-full rounded-xl border border-border bg-card pr-3 pl-10 text-sm text-card-foreground"
            />
          </div>
          <button type="submit" className={outlineActionClass}>Search</button>
        </form>

        <div>
          <label htmlFor="admin-ticket-status" className="sr-only">
            Filter tickets by status
          </label>
          <select
            id="admin-ticket-status"
            value={query.status ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              setQuery((previous) => ({
                ...previous,
                status: value ? (value as AdminTicketStatus) : undefined,
                page: 1,
              }));
            }}
            className="min-h-11 w-full rounded-xl border border-border bg-card px-3 text-sm font-semibold text-card-foreground sm:w-44"
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>{readableStatus(value)}</option>
            ))}
          </select>
        </div>
      </div>

      {status === "loading" && !data ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">Loading tickets</span>
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
      ) : status === "failed" ? (
        <EmptyState
          variant="error"
          title="Couldn’t load tickets"
          description={error?.detail ?? "Please try again."}
          action={
            <button type="button" className={outlineActionClass} onClick={() => void dispatch(loadTickets(query))}>
              Retry
            </button>
          }
        />
      ) : data && items.length === 0 ? (
        <EmptyState
          title="No matching tickets"
          description="Try a different status or clear the search."
          action={
            <button
              type="button"
              className={outlineActionClass}
              onClick={() => { setSearch(""); setQuery({ page: 1, pageSize: 20 }); }}
            >
              Clear filters
            </button>
          }
        />
      ) : data ? (
        <>
          <section
            aria-label="Support tickets"
            aria-busy={status === "loading"}
            className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3 text-xs font-semibold text-muted-foreground sm:px-5">
              <span>{data.total} {data.total === 1 ? "ticket" : "tickets"}</span>
              <span>Updated first</span>
            </div>
            <ul>
              {items.map((ticket) => (
                <li key={ticket.id} className="border-b border-border px-4 py-4 last:border-b-0 sm:px-5">
                  <a
                    href={`/admin/tickets/${ticket.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold hover:text-accent-foreground hover:underline"
                  >
                    <span>{ticket.subject}</span>
                    <StatusBadge tone={statusTone(ticket.status)}>{readableStatus(ticket.status)}</StatusBadge>
                  </a>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {ticket.messageCount} message{ticket.messageCount === 1 ? "" : "s"} · updated{" "}
                    {new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(ticket.updatedAt))}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <nav aria-label="Ticket pages" className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              className={outlineActionClass}
              disabled={page <= 1 || status === "loading"}
              onClick={() => setQuery((previous) => ({ ...previous, page: page - 1 }))}
            >
              Previous
            </button>
            <span className="text-sm text-muted-foreground">Page {page} of {pageCount}</span>
            <button
              type="button"
              className={outlineActionClass}
              disabled={page >= pageCount || status === "loading"}
              onClick={() => setQuery((previous) => ({ ...previous, page: page + 1 }))}
            >
              Next
            </button>
          </nav>
        </>
      ) : null}
    </>
  );
}
