import { randomUUID } from "node:crypto";
import { createRealtime, rawSql } from "@neon/realtime/server";
import { realtimeDbName } from "../src/config/env.js";

/**
 * Proves Neon Realtime end to end:
 *  1. Subscribe (server-side, trusted) to a live query over live_events.
 *  2. Insert a row through Prisma.
 *  3. Assert the subscriber receives it.
 *
 * Run: bun prisma/live-events-demo.ts
 */

if (!process.env.NEON_REALTIME_URL || !process.env.NEON_REALTIME_SECRET) {
  console.error("NEON_REALTIME_URL and NEON_REALTIME_SECRET must be set in .env.local");
  process.exit(1);
}

type LiveEventRow = { id: string; message: string; created_at: string };

const realtime = createRealtime({
  url: process.env.NEON_REALTIME_URL,
  secret: process.env.NEON_REALTIME_SECRET,
  db: realtimeDbName(),
  debugMode: process.env.NODE_ENV === "development",
});

const query = rawSql<LiveEventRow>(
  "SELECT id, message, created_at FROM live_events ORDER BY created_at DESC, id DESC LIMIT 20",
);

async function main() {
  console.log("Subscribing to live_events…");
  const sub = await realtime.subscribe(query);

  const seen = new Set<string>();
  sub.onStateChange((state) => {
    console.log(`[status] ${state.status}`, state.error?.message ?? "");
  });
  sub.onChange((snapshot) => {
    for (const row of snapshot.data ?? []) seen.add(row.id);
    console.log(`[snapshot] ${snapshot.data?.length ?? 0} rows (status: ${snapshot.status})`);
  });

  // Wait until the subscription is live.
  await sub.awaitRows(() => sub.getState().status === "live", 20_000);
  console.log("Subscription is live. Inserting a row…");

  // Insert through Prisma so this is a real write on the same database.
  const { PrismaClient } = await import("@prisma/client");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const message = `hello realtime ${randomUUID().slice(0, 8)}`;
  const inserted = await prisma.liveEvent.create({ data: { message } });
  console.log(`Inserted row ${inserted.id} ("${inserted.message}")`);

  // Wait for the subscriber to receive it.
  await sub.awaitRows((rows) => rows.some((r) => r.id === inserted.id), 15_000);
  console.log("✅ Subscriber received the inserted row.");
  console.log(`   id: ${inserted.id}`);
  console.log(`   message: ${inserted.message}`);

  await prisma.$disconnect();
  sub.unsubscribe();
  realtime.close();
  process.exit(0);
}

main().catch((error) => {
  console.error("❌ Demo failed:", error);
  process.exit(1);
});
