import Link from "next/link";
import { ArrowRight, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { HomeSections } from "@/components/storefront/home-sections";
import { ProductArt } from "@/components/storefront/product-art";

const trustItems = [
  { icon: Truck, title: "Free shipping", copy: "On orders over $75." },
  { icon: RotateCcw, title: "Easy returns", copy: "30-day return window." },
  { icon: ShieldCheck, title: "Secure checkout", copy: "Protected payment." },
];

export default function HomePage() {
  return (
    <main>
      <section className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-14 sm:px-6 md:flex-row md:items-center md:py-20">
        <div className="flex flex-1 flex-col items-start gap-5">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent-foreground">A little more everyday</p>
          <h1 className="max-w-xl text-balance font-display text-5xl leading-tight tracking-tight sm:text-6xl">Good things for wherever life takes you.</h1>
          <p className="max-w-md text-base leading-relaxed text-muted-foreground">Thoughtful essentials for your desk, your home, and the days in between.</p>
          <Link href="/products" className={`${actionClass} gap-2`}>Explore the shop <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        <div className="w-full overflow-hidden rounded-2xl bg-accent md:w-1/2"><ProductArt subject="everyday carry bag" className="aspect-4/3 w-full" /></div>
      </section>

      {/* Trust strip */}
      <section aria-label="Store promises" className="border-y border-border bg-card px-4 py-6 text-card-foreground sm:px-6">
        <ul className="mx-auto grid max-w-6xl grid-cols-1 gap-4 sm:grid-cols-3">
          {trustItems.map(({ icon: Icon, title, copy }) => (
            <li key={title} className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
                <Icon size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{title}</span>
                <span className="block text-xs text-muted-foreground">{copy}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <HomeSections />

      <section className="border-t border-border bg-card px-4 py-12 text-card-foreground sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div><p className="text-sm font-semibold text-accent-foreground">Made for the everyday</p><h2 className="mt-2 font-display text-3xl">Find your next favorite.</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Discover useful pieces for the places you go and the spaces you love.</p></div>
          <Link href="/products" className={outlineActionClass}>Browse all products</Link>
        </div>
      </section>
    </main>
  );
}
