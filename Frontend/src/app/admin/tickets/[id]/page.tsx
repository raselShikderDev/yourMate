"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { loadTicket, replyTicket, transitionTicket } from "@/features/adminTickets/slice";
import { TICKET_TRANSITIONS, type AdminTicketStatus } from "@/features/adminTickets/types";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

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

function problemDetail(error: unknown): string {
  if (typeof error === "object" && error !== null && "detail" in error && typeof error.detail === "string") {
    return error.detail;
  }
  return "That action could not be completed.";
}

export default function AdminTicketDetailPage() {
  const dispatch = useAppDispatch();
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const { data: ticket, status } = useAppSelector((state) => state.adminTickets.detail);
  const mutation = useAppSelector((state) => state.adminTickets.mutation);

  const [reply, setReply] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (id) void dispatch(loadTicket(id));
  }, [dispatch, id]);

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !reply.trim()) return;
    setProblem("");
    try {
      await dispatch(replyTicket({ id, body: reply.trim() })).unwrap();
      setReply("");
    } catch (error) {
      setProblem(problemDetail(error));
    }
  }

  async function moveTicket(to: AdminTicketStatus) {
    if (!id) return;
    setProblem("");
    try {
      await dispatch(transitionTicket({ id, to })).unwrap();
    } catch (error) {
      setProblem(problemDetail(error));
    }
  }

  if (status === "loading" && !ticket) {
    return (
      <div role="status" className="space-y-3">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  if (status === "failed" || !ticket) {
    return (
      <div>
        <Link href="/admin/tickets" className={outlineActionClass}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to tickets
        </Link>
        <p role="alert" className="mt-5 text-sm text-destructive">
          Couldn’t load this ticket.
        </p>
      </div>
    );
  }

  const allowedMoves = TICKET_TRANSITIONS[ticket.status];
  const busy = mutation.status === "loading";

  return (
    <>
      <Link href="/admin/tickets" className={`${outlineActionClass} mb-5`}>
        <ArrowLeft size={16} aria-hidden="true" /> Back to tickets
      </Link>

      <PageHeader
        eyebrow="yourMate / support"
        title={ticket.subject}
        description={`Opened ${new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(ticket.createdAt))}`}
        action={<StatusBadge tone={statusTone(ticket.status)}>{readableStatus(ticket.status)}</StatusBadge>}
      />

      {allowedMoves.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-4">
          <span className="mr-1 text-sm font-semibold text-muted-foreground">Move ticket to</span>
          {allowedMoves.map((move) => (
            <button
              key={move}
              type="button"
              disabled={busy}
              onClick={() => void moveTicket(move)}
              className={outlineActionClass}
            >
              {readableStatus(move)}
            </button>
          ))}
        </div>
      )}

      {problem && (
        <p role="alert" className="mb-4 rounded-xl border border-border bg-background p-3 text-sm text-destructive">
          {problem}
        </p>
      )}

      <section aria-label="Conversation" className="space-y-3">
        {ticket.messages.map((message) => (
          <article
            key={message.id}
            className={`rounded-2xl border p-4 ${
              message.authorRole === "staff" ? "border-accent bg-accent/40" : "border-border bg-card"
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {message.authorRole === "staff" ? "Support" : "Customer"} ·{" "}
              {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(
                new Date(message.createdAt),
              )}
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-card-foreground">{message.body}</p>
          </article>
        ))}
      </section>

      {ticket.status === "closed" ? (
        <p className="mt-6 text-sm text-muted-foreground">This ticket is closed and can no longer receive replies.</p>
      ) : (
        <form onSubmit={sendReply} className="mt-6 flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
          <label htmlFor="admin-ticket-reply" className="flex flex-col gap-1 text-sm font-semibold">
            Reply to customer
            <textarea
              id="admin-ticket-reply"
              className="min-h-24 rounded-xl border border-border bg-background px-3 py-2 text-sm"
              value={reply}
              maxLength={2000}
              onChange={(event) => setReply(event.target.value)}
              required
            />
          </label>
          <button type="submit" className={actionClass} disabled={busy || !reply.trim()}>
            {busy ? "Sending…" : "Send reply"}
          </button>
          <p className="text-xs text-muted-foreground">
            Replying to an open ticket moves it to in-progress automatically.
          </p>
        </form>
      )}
    </>
  );
}
