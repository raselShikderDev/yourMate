"use client";

import { useState } from "react";
import useSWR from "swr";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { createTicket, getTicket, listTickets, replyToTicket } from "@/features/tickets/api";
import type { TicketDetailDto } from "@/features/tickets/types";

const PAGE_SIZE = 10;

/** Customer support center: open tickets, read threads, and reply. */
export default function TicketsPage() {
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const tickets = useSWR(["tickets", page], () => listTickets({ page, pageSize: PAGE_SIZE }));
  const detail = useSWR(
    selectedId ? ["ticket", selectedId] : null,
    () => getTicket(selectedId!),
  );

  const pages = tickets.data ? Math.ceil(tickets.data.total / PAGE_SIZE) : 0;

  return (
    <main className="mx-auto min-h-[65vh] max-w-3xl px-4 py-12 sm:px-6">
      <PageHeader eyebrow="Support" title="Support" description="Open a ticket and we’ll help you out." />

      <NewTicketForm onCreated={(id) => { void tickets.mutate(); setSelectedId(id); }} />

      <section className="mt-10" aria-labelledby="your-tickets">
        <h2 id="your-tickets" className="font-display text-2xl">Your tickets</h2>
        {tickets.error ? (
          <p role="alert" className="mt-4 text-sm text-destructive">Couldn’t load your tickets.</p>
        ) : !tickets.data ? (
          <p role="status" className="mt-4 text-sm text-muted-foreground">Loading tickets…</p>
        ) : tickets.data.items.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">You haven’t opened any tickets yet.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {tickets.data.items.map((ticket) => (
              <li key={ticket.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(ticket.id)}
                  className={`w-full rounded-2xl border p-4 text-left ${
                    selectedId === ticket.id ? "border-accent bg-accent/40" : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-card-foreground">{ticket.subject}</span>
                    <StatusBadge tone={ticket.status === "resolved" || ticket.status === "closed" ? "positive" : ticket.status === "in_progress" ? "accent" : "neutral"}>
                      {ticket.status.replace("_", " ")}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {ticket.messageCount} message{ticket.messageCount === 1 ? "" : "s"} · updated{" "}
                    {new Date(ticket.updatedAt).toLocaleDateString()}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav aria-label="Ticket pages" className="mt-6 flex items-center justify-between gap-3">
            <button className={outlineActionClass} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
            <button className={outlineActionClass} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        )}
      </section>

      {selectedId && (
        <TicketThread
          ticketId={selectedId}
          detail={detail.data}
          isLoading={!detail.data}
          onReplied={() => { void detail.mutate(); void tickets.mutate(); }}
        />
      )}
    </main>
  );
}

function NewTicketForm({ onCreated }: { onCreated: (id: string) => void }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setProblem("");
    try {
      const ticket = await createTicket({ subject: subject.trim(), body: body.trim() });
      setSubject("");
      setBody("");
      onCreated(ticket.id);
    } catch (error) {
      setProblem(typeof error === "object" && error !== null && "detail" in error && typeof error.detail === "string" ? error.detail : "Couldn’t open this ticket.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <h2 className="font-semibold">Open a new ticket</h2>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Subject
        <input className="min-h-11 rounded-xl border border-border bg-background px-3" value={subject} maxLength={160} required onChange={(event) => setSubject(event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Message
        <textarea className="min-h-24 rounded-xl border border-border bg-background px-3" value={body} maxLength={2000} required onChange={(event) => setBody(event.target.value)} />
      </label>
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <button type="submit" className={actionClass} disabled={saving}>{saving ? "Opening…" : "Open ticket"}</button>
    </form>
  );
}

function TicketThread({
  ticketId,
  detail,
  isLoading,
  onReplied,
}: {
  ticketId: string;
  detail: TicketDetailDto | undefined;
  isLoading: boolean;
  onReplied: () => void;
}) {
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !reply.trim()) return;
    setSending(true);
    setProblem("");
    try {
      await replyToTicket(ticketId, reply.trim());
      setReply("");
      onReplied();
    } catch (error) {
      setProblem(typeof error === "object" && error !== null && "detail" in error && typeof error.detail === "string" ? error.detail : "Couldn’t send this reply.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="mt-10" aria-label="Ticket conversation">
      <h2 className="font-display text-2xl">Conversation</h2>
      {isLoading ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">Loading conversation…</p>
      ) : detail ? (
        <>
          <ul className="mt-4 flex flex-col gap-3">
            {detail.messages.map((message) => (
              <li
                key={message.id}
                className={`rounded-2xl border p-4 ${
                  message.authorRole === "staff" ? "border-accent bg-accent/40" : "border-border bg-card"
                }`}
              >
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {message.authorRole === "staff" ? "Support" : "You"} ·{" "}
                  {new Date(message.createdAt).toLocaleString()}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-card-foreground">{message.body}</p>
              </li>
            ))}
          </ul>
          {detail.status === "closed" ? (
            <p className="mt-4 text-sm text-muted-foreground">This ticket is closed.</p>
          ) : (
            <form onSubmit={submit} className="mt-6 flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Reply
                <textarea className="min-h-24 rounded-xl border border-border bg-background px-3" value={reply} maxLength={2000} onChange={(event) => setReply(event.target.value)} />
              </label>
              {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
              <button type="submit" className={actionClass} disabled={sending}>{sending ? "Sending…" : "Send reply"}</button>
            </form>
          )}
        </>
      ) : null}
    </section>
  );
}
