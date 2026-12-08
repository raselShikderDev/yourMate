import { apiClient } from "../../lib/api/client";
import type { SealedLiveQuery } from "@neon/realtime/client";
import type { LiveEventRow } from "./types";

/** Fetch a short-lived sealed capability for the live_events feed. */
export async function sealLiveEvents(): Promise<SealedLiveQuery<LiveEventRow>> {
  return apiClient.get("/store/live-events/live").then((res) => res.data);
}
