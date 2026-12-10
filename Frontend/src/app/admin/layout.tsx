"use client";

import { ArrowLeft, ClipboardList, LogOut, MessageSquareText, Package, Tags, TicketPercent } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { loadProfile, signOut } from "@/features/auth/slice";
import { isBackOfficeRole } from "@/features/auth/types";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, status } = useAppSelector((state) => state.auth);
  const isLogin = pathname === "/admin/login";
  // ADMIN and SUPER_ADMIN see the money-config surface (coupons); STAFF does not.
  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";

  useEffect(() => {
    if (!isLogin && status === "idle") void dispatch(loadProfile());
  }, [dispatch, isLogin, status]);

  useEffect(() => {
    if (isLogin || status !== "succeeded") return;

    if (!user) {
      router.replace("/admin/login");
    } else if (!isBackOfficeRole(user.role)) {
      router.replace("/account");
    }
  }, [isLogin, router, status, user]);

  async function handleSignOut() {
    try {
      await dispatch(signOut()).unwrap();
      router.replace("/admin/login");
    } catch {
      // Retain the current view when ending the session fails.
    }
  }

  if (isLogin) return <>{children}</>;

  if (status !== "succeeded" || !user || !isBackOfficeRole(user.role)) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-4 text-foreground">
        {status === "failed" ? (
          <div className="text-center">
            <p role="alert" className="text-sm text-destructive">
              Couldn’t check your staff session.
            </p>
            <button
              type="button"
              className="mt-4 min-h-11 rounded-full border border-border bg-card px-5 text-sm font-semibold"
              onClick={() => void dispatch(loadProfile())}
            >
              Retry
            </button>
          </div>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">
            Opening the order desk…
          </p>
        )}
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-semibold">
            <ArrowLeft size={17} aria-hidden="true" />
            yourMate
            <span className="rounded-full bg-accent px-2.5 py-1 text-xs text-accent-foreground">
              {user.role === "SUPER_ADMIN" ? "Super Admin" : user.role === "ADMIN" ? "Admin" : "Staff"}
            </span>
          </Link>

          <nav aria-label="Staff navigation" className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/orders"
              aria-current={pathname.startsWith("/admin/orders") ? "page" : undefined}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
            >
              <ClipboardList size={16} aria-hidden="true" />
              Orders
            </Link>
            <Link
              href="/admin/tickets"
              aria-current={pathname.startsWith("/admin/tickets") ? "page" : undefined}
              className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
            >
              <MessageSquareText size={16} aria-hidden="true" />
              Tickets
            </Link>
            {isAdmin && (
              <Link
                href="/admin/coupons"
                aria-current={pathname.startsWith("/admin/coupons") ? "page" : undefined}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
              >
                <TicketPercent size={16} aria-hidden="true" />
                Coupons
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin/products"
                aria-current={pathname.startsWith("/admin/products") ? "page" : undefined}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
              >
                <Package size={16} aria-hidden="true" />
                Products
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin/catalog"
                aria-current={pathname.startsWith("/admin/catalog") ? "page" : undefined}
                className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
              >
                <Tags size={16} aria-hidden="true" />
                Categories
              </Link>
            )}
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
            >
              <LogOut size={16} aria-hidden="true" />
              Sign out
            </button>
          </nav>
        </div>
      </header>

      <main
        id="admin-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12"
      >
        {children}
      </main>
    </div>
  );
}