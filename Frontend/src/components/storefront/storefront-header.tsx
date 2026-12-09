"use client";

import { ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAppSelector } from "@/store/hooks";
import { outlineActionClass } from "../shared/empty-state";

export function StorefrontHeader() {
  const pathname = usePathname();
  const itemCount = useAppSelector((state) => state.cart.data?.itemCount);
  const [bump, setBump] = useState(false);
  const prevCount = useRef<number | undefined>(undefined);

  // Bump the cart badge whenever the item count rises (something was added).
  useEffect(() => {
    if (itemCount !== undefined && prevCount.current !== undefined && itemCount > prevCount.current) {
      setBump(true);
      const timer = setTimeout(() => setBump(false), 400);
      prevCount.current = itemCount;
      return () => clearTimeout(timer);
    }
    prevCount.current = itemCount;
  }, [itemCount]);

  return (
    <header className="border-b border-border bg-card text-card-foreground">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
        <Link href="/" aria-label="yourMate home" className="inline-flex min-h-11 items-center gap-2.5 rounded-lg font-semibold tracking-tight">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Store size={17} aria-hidden="true" />
          </span>
          yourMate
        </Link>
        <nav aria-label="Store navigation" className="flex items-center gap-1.5 sm:gap-4">
          <Link
            href="/products"
            aria-current={pathname === "/products" ? "page" : undefined}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
          >
            Shop
          </Link>
          <Link
            href="/account"
            aria-current={pathname?.startsWith("/account") ? "page" : undefined}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
          >
            Account
          </Link>
          <Link href="/cart" className={outlineActionClass} aria-current={pathname === "/cart" ? "page" : undefined}>
            <ShoppingBag size={16} aria-hidden="true" className="mr-1.5" />
            <span className={`inline-block ${bump ? "animate-bump" : ""}`}>
              Cart{itemCount !== undefined && itemCount > 0 ? ` (${itemCount})` : ""}
            </span>
          </Link>
        </nav>
      </div>
    </header>
  );
}