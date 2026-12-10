import type { ReactNode } from "react";
import Link from "next/link";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <StorefrontHeader />
      {children}
      <footer className="border-t border-border px-4 py-8 text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <p className="m-0">yourMate · Everyday essentials, thoughtfully chosen.</p>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <FooterLink href="/help">Help</FooterLink>
            <FooterLink href="/shipping-returns">Shipping &amp; returns</FooterLink>
            <FooterLink href="/about">About</FooterLink>
            <FooterLink href="/privacy">Privacy</FooterLink>
            <FooterLink href="/terms">Terms</FooterLink>
          </nav>
        </div>
      </footer>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center font-semibold text-muted-foreground hover:text-accent-foreground hover:underline"
    >
      {children}
    </Link>
  );
}
