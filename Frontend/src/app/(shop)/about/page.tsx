import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "About",
  description: "What yourMate is, how it is built, and what this storefront demo does and does not do.",
};

export default function AboutPage() {
  return (
    <main className="mx-auto min-h-[65vh] max-w-3xl px-4 py-12 sm:px-6">
      <PageHeader
        eyebrow="About"
        title="A little more everyday."
        description="Thoughtful essentials for your desk, your home, and the days in between."
      />

      <div className="flex flex-col gap-6 text-base leading-relaxed text-muted-foreground [&_h2]:text-2xl [&_h2]:font-display [&_h2]:tracking-tight [&_h2]:text-foreground [&_p]:max-w-2xl">
        <h2>What this is</h2>
        <p>
          yourMate is a single-retailer storefront built as a development project. It is structured as a
          Bun monorepo: an Express API backed by PostgreSQL and Redis, and a Next.js storefront in front
          of it. This About page, like the rest of the shop, runs on that same storefront.
        </p>
        <p>
          The collection is intentionally small — lighting, audio, workspace, and everyday pieces chosen
          to be useful in more than one place.
        </p>

        <h2>What this build does not do</h2>
        <p>
          This is a development build, not a production storefront. It does not collect payments, place
          real orders, persist data across reloads, or authenticate real customers. Checkout is simulated,
          and an order marked “paid” does not mean money was collected. The banner at the top of every
          page calls this out so it is never a surprise.
        </p>
        <p>
          Product illustrations are decorative collection artwork, not product photographs. Product
          reviews are fixture content shown for demonstration.
        </p>

        <h2>Under the hood</h2>
        <p>
          The storefront keeps prices as integer cents (no floating-point money), reserves inventory with
          PostgreSQL row locks, and makes checkout idempotent using a request key. The order desk enforces
          a small state machine so an order can only move between legal statuses.
        </p>
        <p>
          If you are curious about the engineering, the source and its architecture notes live in the
          project repository.
        </p>
      </div>
    </main>
  );
}
