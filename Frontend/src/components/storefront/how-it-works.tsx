import { RotateCcw, ShoppingBag, Truck, type LucideIcon } from "lucide-react";

type Step = {
  icon: LucideIcon;
  title: string;
  description: string;
};

const steps: Step[] = [
  {
    icon: ShoppingBag,
    title: "Browse the collection",
    description: "Explore everyday essentials across home, work, and travel.",
  },
  {
    icon: Truck,
    title: "Fast, free shipping",
    description: "Free standard shipping on orders over $75.",
  },
  {
    icon: RotateCcw,
    title: "Easy returns",
    description: "30-day return window on every order.",
  },
];

export function HowItWorks() {
  return (
    <section aria-label="How it works" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h2 className="font-display text-3xl tracking-tight">How it works</h2>
      <div className="mt-6 grid gap-6 sm:grid-cols-3">
        {steps.map((step, index) => (
          <article
            key={step.title}
            className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card p-6 text-center text-card-foreground"
          >
            <span className="grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
              <step.icon size={24} aria-hidden="true" />
            </span>
            <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground">
              Step {index + 1} of {steps.length}
            </p>
            <h3 className="text-lg font-semibold">{step.title}</h3>
            <p className="text-sm text-muted-foreground">{step.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
