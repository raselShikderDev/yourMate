import { describe, expect, it } from "vitest";
import {
  connectionChanged,
  eventReceived,
  liveEventsReducer,
} from "@/features/live-events/slice";

describe("live events slice", () => {
  it("appends a committed event to state", () => {
    const next = liveEventsReducer(
      undefined,
      eventReceived({ id: "e1", message: "hi", createdAt: "2026-01-01T00:00:00Z" }),
    );
    expect(next.events).toHaveLength(1);
    expect(next.events[0]?.message).toBe("hi");
  });

  it("does not duplicate an event that is already present", () => {
    const seeded = liveEventsReducer(
      undefined,
      eventReceived({ id: "e1", message: "hi", createdAt: "2026-01-01T00:00:00Z" }),
    );
    const next = liveEventsReducer(
      seeded,
      eventReceived({ id: "e1", message: "hi", createdAt: "2026-01-01T00:00:00Z" }),
    );
    expect(next.events).toHaveLength(1);
  });

  it("tracks the realtime connection state", () => {
    const connected = liveEventsReducer(undefined, connectionChanged(true));
    expect(connected.connected).toBe(true);
    const disconnected = liveEventsReducer(connected, connectionChanged(false));
    expect(disconnected.connected).toBe(false);
  });
});
