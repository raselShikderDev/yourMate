import type { ReactNode } from "react";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <StorefrontHeader />
      {children}
      <footer className="border-t border-border px-4 py-8 text-center text-sm text-muted-foreground">yourMate · Everyday essentials, thoughtfully chosen.</footer>
    </div>
  );
}
