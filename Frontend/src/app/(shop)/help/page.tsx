import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Help & FAQ",
  description: "Answers about this storefront demo, plus contact details for the yourMate team.",
};

type QA = { q: string; a: string };

const faqs: QA[] = [
  {
    q: "Is this a real store?",
    a: "No. yourMate is a development build. It does not collect payments, place real orders, or persist data across page reloads. Checkout is simulated, and the banner on every page says so.",
  },
  {
    q: "What happens when I check out?",
    a: "Checkout creates a simulated order so you can walk the whole flow end to end. Nothing is charged and nothing is shipped. The confirmation shows a demo order number and a total, and explicitly notes that no payment was collected.",
  },
  {
    q: "Why did my cart empty out?",
    a: "This build does not persist state across reloads. Refreshing the page resets the catalog, cart, and any demo session back to its starting point.",
  },
  {
    q: "Do I need an account to shop?",
    a: "No. You can browse, add to your cart, and walk through simulated checkout as a guest. The Account area is for viewing demo order history after signing in.",
  },
  {
    q: "Are the product photos real?",
    a: "Product illustrations are decorative collection artwork, not photographs. Product reviews are fixture content shown for demonstration.",
  },
  {
    q: "How are shipping costs worked out?",
    a: "Shipping is calculated at checkout. The demo offers a standard and an express option, and the available cost for each is shown when you choose one. For the specific amounts, see Shipping & returns.",
  },
];

export default function HelpPage() {
  return (
    <main className="mx-auto min-h-[65vh] max-w-3xl px-4 py-12 sm:px-6">
      <PageHeader
        eyebrow="Help & FAQ"
        title="How can we help?"
        description="Common questions about this storefront, and how to reach the team."
      />

      <section aria-labelledby="faq-heading" className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
        <h2 id="faq-heading" className="sr-only">Frequently asked questions</h2>
        {faqs.map((item) => (
          <details key={item.q} className="group px-5 py-4 sm:px-6">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-card-foreground marker:hidden">
              {item.q}
              <span aria-hidden="true" className="shrink-0 text-muted-foreground transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">{item.a}</p>
          </details>
        ))}
      </section>

      <section aria-labelledby="contact-heading" className="mt-10">
        <h2 id="contact-heading" className="font-display text-2xl tracking-tight">Contact</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          This is a development project, so there is no live support inbox yet.
        </p>
        {/* TODO(contact): replace with the real support email and, if applicable,
            a mailing address or contact form once the business provides one. */}
        <dl className="mt-4 grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-card-foreground">Email</dt>
            <dd>TODO — add support email</dd>
          </div>
          <div>
            <dt className="font-semibold text-card-foreground">Mailing address</dt>
            <dd>TODO — add business address</dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
