import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Shipping & returns",
  description: "Shipping options and rates for this storefront, plus returns and order status basics.",
};

export default function ShippingPage() {
  return (
    <main className="mx-auto min-h-[65vh] max-w-3xl px-4 py-12 sm:px-6">
      <PageHeader
        eyebrow="Shipping & returns"
        title="Getting it to you."
        description="How shipping works at checkout, what an order status means, and the basics of returns."
      />

      <div className="flex flex-col gap-8 text-base leading-relaxed text-muted-foreground [&_h2]:text-2xl [&_h2]:font-display [&_h2]:tracking-tight [&_h2]:text-foreground [&_p]:max-w-2xl">
        <section aria-labelledby="options-heading">
          <h2 id="options-heading">Shipping options</h2>
          <p>
            Shipping is calculated at checkout based on the method you choose. This build offers two
            options:
          </p>
          <dl className="mt-4 grid gap-3 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:grid-cols-2">
            <div>
              <dt className="font-semibold">Standard</dt>
              <dd className="mt-1 text-muted-foreground">$5.00</dd>
            </div>
            <div>
              <dt className="font-semibold">Express</dt>
              <dd className="mt-1 text-muted-foreground">$15.00</dd>
            </div>
          </dl>
          <p className="mt-3">
            These are the rates the demo checkout uses. They are development values, not a live carrier
            quote, and no tracking or label is generated.
          </p>
        </section>

        <section aria-labelledby="status-heading">
          <h2 id="status-heading">Order status</h2>
          <p>
            Every order sits in one of a small set of statuses, and staff move it forward one legal step at
            a time. From placement, an order moves through pending, confirmed, and processing, then to
            shipped and delivered, and finally completed. A completed order can be refunded, which is
            terminal.
          </p>
          <p className="mt-3">
            You can follow your own demo orders from the <strong>Account</strong> area once signed in.
          </p>
        </section>

        <section aria-labelledby="returns-heading">
          <h2 id="returns-heading">Returns &amp; refunds</h2>
          <p>
            Cancelling an order releases any reserved inventory, but this build does not issue a refund or
            update a simulated payment record. A refund is a terminal status that staff can apply to a
            completed order.
          </p>
          {/* TODO(returns): add the real return window, eligibility rules, and
              refund method once the business confirms them. Do not invent a
              number of days or a guarantee. */}
          <p className="mt-3">
            TODO — add return window and eligibility details.
          </p>
        </section>

        <section aria-labelledby="demo-heading">
          <h2 id="demo-heading">A note on this demo</h2>
          <p>
            This is a development build. No payments are collected, no orders are placed, and nothing is
            shipped. The values above describe how the software is designed to behave, not a live
            fulfillment promise.
          </p>
        </section>
      </div>
    </main>
  );
}
