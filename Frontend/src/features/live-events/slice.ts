import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { createRealtimeClient } from "@neon/realtime/client";
import type { RealtimeClient, MaterializedLiveQuerySubscription } from "@neon/realtime/client";
import { sealLiveEvents } from "./api";
import type { LiveEventDto, LiveEventRow } from "./types";

type LiveEventsState = {
  events: LiveEventDto[];
  connected: boolean;
};

const initialState: LiveEventsState = {
  events: [],
  connected: false,
};

const toEvent = (row: LiveEventRow): LiveEventDto => ({
  id: row.id,
  message: row.message,
  createdAt: row.created_at,
});

let activeSubscription: MaterializedLiveQuerySubscription<LiveEventRow> | null = null;
let activeClient: RealtimeClient | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function clearReconnectTimer(): void {
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function closeActive(): void {
  clearReconnectTimer();
  activeSubscription?.unsubscribe();
  activeSubscription = null;
  activeClient?.close();
  activeClient = null;
}

/**
 * Opens the Neon Realtime subscription for the live_events feed.
 *
 * Fetches a sealed capability from the backend, subscribes through the
 * Neon Realtime proxy, and appends committed rows to state. On any
 * connection drop it tears down and retries after a short backoff so the
 * storefront feed survives transient network failures.
 */
export const subscribeLiveEvents = createAsyncThunk<void, void>(
  "liveEvents/subscribe",
  async (_, { dispatch }) => {
  const proxyUrl = process.env.NEXT_PUBLIC_NEON_REALTIME_URL;
  if (!proxyUrl) {
    // Realtime not configured in this deployment; leave the feed empty
    // rather than failing the storefront.
    dispatch(connectionChanged(false));
    return;
  }

  closeActive();

  const sealed = await sealLiveEvents();
  const client = createRealtimeClient({ url: proxyUrl });
  activeClient = client;

  const subscription = client.subscribe<LiveEventRow>(sealed);
  activeSubscription = subscription;

  subscription.onUpdate((update) => {
    if (update.type === "rows") {
      for (const { row } of update.rows) {
        dispatch(eventReceived(toEvent(row)));
      }
    }
  });

  subscription.onStateChange((state) => {
    dispatch(connectionChanged(state.status === "live"));
    // An error means automatic recovery stopped; a stale capability never
    // resumes on its own. Re-open with a fresh sealed capability.
    if (state.status === "error" || state.status === "stale") {
      void dispatch(reconnectLiveEvents());
    }
  });

  // Surface a live snapshot if rows are already materialized.
  const snapshot = subscription.getSnapshot();
  if (snapshot.data) {
    for (const row of snapshot.data) {
      dispatch(eventReceived(toEvent(row)));
    }
  }
});

/** Tear down and re-open the subscription after a drop. */
export const reconnectLiveEvents = createAsyncThunk<void, void>(
  "liveEvents/reconnect",
  async (_, { dispatch }) => {
    clearReconnectTimer();
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void dispatch(subscribeLiveEvents());
    }, 2_000);
  },
);

const liveEventsSlice = createSlice({
  name: "liveEvents",
  initialState,
  reducers: {
    eventReceived(state, action: PayloadAction<LiveEventDto>) {
      // Dedup by id: Neon can replay a row on reconnect.
      if (!state.events.some((e) => e.id === action.payload.id)) {
        state.events.unshift(action.payload);
        if (state.events.length > 20) state.events.length = 20;
      }
    },
    connectionChanged(state, action: PayloadAction<boolean>) {
      state.connected = action.payload;
    },
  },
});

export const { eventReceived, connectionChanged } = liveEventsSlice.actions;
export const liveEventsReducer = liveEventsSlice.reducer;
export default liveEventsSlice.reducer;
export type { LiveEventsState };
