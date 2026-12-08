import { createRealtime, rawSql } from "@neon/realtime/server";
import { env, realtimeDbName } from "../config/env.js";
import { logger } from "./logger.js";

/**
 * Neon Realtime direct server.
 *
 * Sealed with `NEON_REALTIME_SECRET` so SQL and parameters never reach the
 * client. Supplying `url` enables trusted server-side `subscribe()`.
 *
 * `debugMode` is on in development only: it exposes schema/table/column names
 * in subscription errors.
 */
function createRealtimeServer() {
  if (!env.NEON_REALTIME_SECRET || !env.NEON_REALTIME_URL) {
    return null;
  }
  return createRealtime({
    url: env.NEON_REALTIME_URL,
    secret: env.NEON_REALTIME_SECRET,
    db: realtimeDbName(),
    debugMode: env.NODE_ENV === "development",
  });
}

export const realtime = createRealtimeServer();

/** A live query over the `live_events` demo table (primary key: `id`). */
export function liveEventsQuery() {
  return rawSql<{ id: string; message: string; created_at: string }>(
    "SELECT id, message, created_at FROM live_events ORDER BY created_at DESC, id DESC LIMIT 20",
  );
}

/** Seal the live query for a client subscription (bearer capability). */
export async function sealLiveEvents() {
  if (!realtime) {
    throw new Error("Neon Realtime is not configured");
  }
  return realtime.seal({ query: liveEventsQuery() });
}

export function logRealtimeStatus(prefix: string, state: { status: string; error?: { message: string } }) {
  if (state.status === "error") {
    logger.error({ err: state.error?.message }, `${prefix}: ${state.status}`);
  } else {
    logger.info({ status: state.status }, `${prefix}: ${state.status}`);
  }
}
