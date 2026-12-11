/**
 * Vercel serverless entry point.
 *
 * The long-running server (`src/server.ts`) calls `app.listen()`, which cannot
 * run on serverless platforms where the process is spun up per request and
 * frozen between invocations. This entry exports the same Express `app` with no
 * listen call, so Vercel can mount it as a Node function. Local dev, Docker, and
 * `bun run start` still use `src/server.ts` unchanged.
 *
 * Vercel's Node/Bun helper re-exports the handler. The `export` is what Vercel
 * maps an incoming request onto; it must be the Express app itself.
 */
import { app } from "../src/app.js";

export default app;
