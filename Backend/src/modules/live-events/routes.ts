import { randomUUID } from "node:crypto";
import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { sealLiveEvents } from "../../lib/realtime.js";
import { createLiveEventSchema } from "./schemas.js";
import { validate } from "../../middleware/validate.js";

/**
 * Mounted at /api/v1/store/live-events.
 *
 * `GET /live` returns a sealed live query (a short-lived bearer capability the
 * client subscribes to). The sealed query keeps its SQL and parameters hidden.
 * `POST /` inserts a row and returns the transaction id, so a subscriber can
 * `awaitTxId()` to confirm it has synced.
 */
export const liveEventRoutes = Router();

liveEventRoutes.get("/live", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json(await sealLiveEvents());
});

liveEventRoutes.post(
  "/",
  validate(createLiveEventSchema, "body"),
  async (req, res) => {
    const { message } = res.locals.validated.body as { message: string };
    const id = randomUUID();
    // Insert and read the committing transaction id in one statement, so the
    // txid belongs to the same transaction as the insert.
    const [row] = await prisma.$queryRaw<
      [{ id: string; message: string; created_at: Date; txid: string }]
    >`
      INSERT INTO "live_events" ("id", "message")
      VALUES (${id}, ${message})
      RETURNING "id", "message", "created_at", pg_current_xact_id()::text AS "txid"`;
    res.status(201).json({
      kind: "committed",
      txid: row.txid,
      event: {
        id: row.id,
        message: row.message,
        createdAt: row.created_at,
      },
    });
  },
);
