import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What this storefront does and does not do with information you enter.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-[65vh] max-w-3xl px-4 py-12 sm:px-6">
      <PageHeader
        eyebrow="Privacy policy"
        title="Your privacy."
        description="A plain-language summary of how this storefront handles the information you enter."
      />

      <div className="flex flex-col gap-8 text-base leading-relaxed text-muted-foreground [&_h2]:text-2xl [&_h2]:font-display [&_h2]:tracking-tight [&_h2]:text-foreground [&_p]:max-w-2xl">
        <section aria-labelledby="collect-heading">
          <h2 id="collect-heading">What this storefront holds</h2>
          <p>
            This storefront is served with seeded sample data and does not operate a live customer
            database, and it does not sell or share anything. When you interact with it, the software
            keeps only what it needs to run the flow:
          </p>
          <ul className="mt-3 max-w-2xl list-disc space-y-2 pl-5">
            <li>The items in your cart while you browse.</li>
            <li>The address and contact fields you type at checkout, held only to render the order.</li>
            <li>A sign-in session if you visit the Account area.</li>
          </ul>
        </section>

        <section aria-labelledby="persist-heading">
          <h2 id="persist-heading">What is not kept</h2>
          <p>
            Nothing you enter here is a real customer record. The storefront does not persist data across
            reloads, so a refresh clears the catalog, cart, and session. Do not enter real personal or
            payment information — the checkout page says this too.
          </p>
        </section>

        <section aria-labelledby="payments-heading">
          <h2 id="payments-heading">Payments</h2>
          <p>
            No payment is collected. Checkout records an order so the flow can complete, but no card
            number is captured and no charge is made. An order marked “paid” does not mean money moved.
          </p>
        </section>

        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading">Questions</h2>
          <p>
            {/* TODO(privacy): add the real privacy contact or data-protection
                contact, and review this summary against the applicable privacy
                law before any production use. */}
            TODO — add a privacy contact before production use.
          </p>
        </section>
      </div>
    </main>
  );
}
