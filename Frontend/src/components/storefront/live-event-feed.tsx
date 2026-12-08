"use client";

import { useAppSelector } from "@/store/hooks";

/**
 * A small read-only feed of recent storefront activity streamed from the
 * backend via Neon Realtime. Renders nothing until the subscription is live.
 */
export function LiveEventFeed() {
  const { events, connected } = useAppSelector((state) => state.liveEvents);

  if (events.length === 0) return null;

  return (
    <aside
      aria-label="Live activity"
      className="rounded-2xl border border-border bg-card p-5 text-card-foreground"
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-accent-foreground">
        <span
          aria-hidden="true"
          className={`inline-block size-2 rounded-full ${connected ? "bg-green-600" : "bg-muted-foreground"}`}
        />
        Live activity
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {events.slice(0, 5).map((event) => (
          <li key={event.id} className="text-sm leading-relaxed text-muted-foreground">
            {event.message}
          </li>
        ))}
      </ul>
    </aside>
  );
}
