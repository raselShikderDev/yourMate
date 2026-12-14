"use client";

import { Gift, Menu, ShoppingBag, Store, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAppSelector } from "@/store/hooks";

export function StorefrontHeader() {
  const pathname = usePathname();
  const itemCount = useAppSelector((state) => state.cart.data?.itemCount);
  const [bump, setBump] = useState(false);
  const prevCount = useRef<number | undefined>(undefined);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (itemCount !== undefined && prevCount.current !== undefined && itemCount > prevCount.current) {
      setBump(true);
      const timer = setTimeout(() => setBump(false), 400);
      prevCount.current = itemCount;
      return () => clearTimeout(timer);
    }
    prevCount.current = itemCount;
  }, [itemCount]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const navLinkClass = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold transition-colors hover:bg-accent hover:text-accent-foreground ${
      active ? "bg-accent text-accent-foreground" : ""
    }`;

  return (
    <header className="border-b border-border bg-card text-card-foreground">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
        <Link href="/" aria-label="yourMate home" className="inline-flex min-h-11 items-center gap-2.5 rounded-md font-semibold tracking-tight">
          <span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
            <Store size={17} aria-hidden="true" />
          </span>
          yourMate
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Store navigation" className="hidden items-center gap-1.5 sm:flex">
          <Link href="/offers" aria-current={pathname === "/offers" ? "page" : undefined} className={navLinkClass(pathname === "/offers")}>
            Offers
          </Link>
          <Link href="/products" aria-current={pathname === "/products" ? "page" : undefined} className={navLinkClass(pathname === "/products")}>
            Shop
          </Link>
          <Link href="/account" aria-current={pathname?.startsWith("/account") ? "page" : undefined} className={navLinkClass(pathname?.startsWith("/account") || false)}>
            Account
          </Link>
          <Link href="/cart" aria-current={pathname === "/cart" ? "page" : undefined} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold text-card-foreground transition-colors hover:border-ring hover:bg-accent hover:text-accent-foreground">
            <ShoppingBag size={16} aria-hidden="true" />
            <span className={`inline-block ${bump ? "animate-bump" : ""}`}>
              Cart{itemCount !== undefined && itemCount > 0 ? ` (${itemCount})` : ""}
            </span>
          </Link>
        </nav>

        {/* Mobile toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-controls="store-mobile-nav"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          className="grid size-11 place-items-center rounded-md hover:bg-accent sm:hidden"
        >
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      {/* Mobile nav */}
      {menuOpen && (
        <nav id="store-mobile-nav" aria-label="Mobile store navigation" className="border-t border-border px-4 py-3 sm:hidden">
          <div className="flex flex-col gap-1">
            <Link href="/offers" aria-current={pathname === "/offers" ? "page" : undefined} className={navLinkClass(pathname === "/offers")}>
              <Gift size={16} aria-hidden="true" className="mr-2" />
              Offers
            </Link>
            <Link href="/products" aria-current={pathname === "/products" ? "page" : undefined} className={navLinkClass(pathname === "/products")}>
              Shop
            </Link>
            <Link href="/account" aria-current={pathname?.startsWith("/account") ? "page" : undefined} className={navLinkClass(pathname?.startsWith("/account") || false)}>
              Account
            </Link>
            <Link href="/cart" aria-current={pathname === "/cart" ? "page" : undefined} className={navLinkClass(pathname === "/cart")}>
              <ShoppingBag size={16} aria-hidden="true" className="mr-2" />
              Cart{itemCount !== undefined && itemCount > 0 ? ` (${itemCount})` : ""}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
