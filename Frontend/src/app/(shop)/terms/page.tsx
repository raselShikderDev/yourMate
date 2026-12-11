import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms that apply to using this development storefront.",
};

export default function TermsPage() {
  return (
    <main className="mx-auto min-h-[65vh] max-w-3xl px-4 py-12 sm:px-6">
      <PageHeader
        eyebrow="Terms of service"
        title="Terms of this demo."
        description="What you can expect from this development build, and what we ask of you while using it."
      />

      <div className="flex flex-col gap-8 text-base leading-relaxed text-muted-foreground [&_h2]:text-2xl [&_h2]:font-display [&_h2]:tracking-tight [&_h2]:text-foreground [&_p]:max-w-2xl">
        <section aria-labelledby="accept-heading">
          <h2 id="accept-heading">Using this site</h2>
          <p>
            yourMate is a development build made available so the storefront software can be reviewed and
            tested. By using it you agree to treat it as the demonstration it is. You may browse, add items
            to a cart, and walk through simulated checkout.
          </p>
        </section>

        <section aria-labelledby="no-orders-heading">
          <h2 id="no-orders-heading">No orders, payments, or shipments</h2>
          <p>
            Placing a “demo order” does not create a purchase. No payment is collected, no goods are
            shipped, and nothing you enter forms a binding agreement to buy anything. An order marked
            “paid” only reflects a simulated payment record inside the software.
          </p>
        </section>

        <section aria-labelledby="accuracy-heading">
          <h2 id="accuracy-heading">Content and accuracy</h2>
          <p>
            Product names, descriptions, prices, and reviews are demonstration content. Product
            illustrations are decorative collection artwork, not photographs. Prices are shown in a demo
            currency and do not constitute an offer to sell at that price.
          </p>
        </section>

        <section aria-labelledby="data-heading">
          <h2 id="data-heading">Information you enter</h2>
          <p>
            Please do not enter real personal or payment information. This build does not persist data
            across reloads in its demo mode. See the <strong>Privacy policy</strong> for more on what is
            and is not kept.
          </p>
        </section>

        <section aria-labelledby="changes-heading">
          <h2 id="changes-heading">Changes and limits</h2>
          <p>
            This software is provided as-is for development purposes. Behavior, data, and availability can
            change without notice, and the build may be reset at any time. No warranty is offered for
            production use.
          </p>
          {/* TODO(legal): have counsel review and complete these terms, including
              governing law and liability, before any production launch. */}
          <p className="mt-3">TODO — review governing law and liability terms before production use.</p>
        </section>
      </div>
    </main>
  );
}
