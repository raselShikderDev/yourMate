"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ReasonModal } from "@/components/shared/confirmation-modal";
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
  const [pendingMove, setPendingMove] = useState<AdminTicketStatus | null>(null);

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

  async function moveTicket(to: AdminTicketStatus, reason: string) {
    if (!id) return;
    setProblem("");
    try {
      await dispatch(transitionTicket({ id, to, reason })).unwrap();
    } catch (error) {
      setProblem(problemDetail(error));
    } finally {
      setPendingMove(null);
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
  const statusLogs = ticket.statusLogs ?? [];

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
              onClick={() => setPendingMove(move)}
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

      <section aria-label="Status history" className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-3 text-sm font-semibold">Status history</h2>
        {statusLogs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No status changes recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/10">
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Time</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Action</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">By whom</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Reason</th>
                </tr>
              </thead>
              <tbody>
                {statusLogs.map((log) => (
                  <tr key={log.id} className="border-b border-border">
                    <td className="px-3 py-2 text-xs font-medium">
                      {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(
                        new Date(log.createdAt),
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs font-medium">
                      {log.fromStatus ? `${readableStatus(log.fromStatus)} → ${readableStatus(log.toStatus)}` : readableStatus(log.toStatus)}
                    </td>
                    <td className="px-3 py-2 text-xs font-medium">
                      {log.actor ? `${log.actor.firstName} ${log.actor.lastName}`.trim() : "System"}
                    </td>
                    <td className="px-3 py-2 text-xs font-medium">{log.reason || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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

      <ReasonModal
        open={pendingMove !== null}
        onClose={() => setPendingMove(null)}
        onConfirm={(reason) => {
          if (pendingMove) void moveTicket(pendingMove, reason);
        }}
        title={pendingMove ? `Move to ${readableStatus(pendingMove)}` : "Move ticket"}
        description={
          pendingMove
            ? `Move this ticket from ${readableStatus(ticket.status)} to ${readableStatus(pendingMove)}?`
            : "A reason is required for every transition."
        }
        confirmLabel="Move ticket"
        loading={busy}
        reasonLabel="Reason"
        reasonPlaceholder="Why is this ticket being moved?"
      />
    </>
  );
}
