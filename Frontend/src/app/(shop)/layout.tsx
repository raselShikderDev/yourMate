import type { ReactNode } from "react";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <StorefrontHeader />
      <div className="border-b border-border bg-accent px-4 py-2 text-center text-sm text-accent-foreground">
        Demo storefront: products, carts, and orders are simulated and are not saved permanently.
      </div>
      {children}
      <footer className="border-t border-border px-4 py-8 text-center text-sm text-muted-foreground">yourMate · Everyday essentials, thoughtfully chosen.</footer>
    </div>
  );
}
