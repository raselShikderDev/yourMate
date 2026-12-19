"use client";

import { ArrowLeft, LogOut, MessageSquareText, Package, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { loadProfile, signOut } from "@/features/auth/slice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

export default function AccountLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, status, error } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (status === "idle") void dispatch(loadProfile());
  }, [dispatch, status]);

  useEffect(() => {
    if (status === "succeeded") {
      if (!user) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      } else if (user.role !== "CUSTOMER") {
        router.replace("/admin");
      }
      return;
    }
    // A rejected 401 means the session check confirmed "not logged in" (the
    // client can surface 401 as a rejection when refresh also fails), so send
    // the visitor to login rather than showing an error screen. Any other
    // failure is a real network/server problem and keeps the retry UI below.
    if (status === "failed" && error?.status === 401) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [error?.status, pathname, router, status, user]);

  async function logout() {
    try {
      await dispatch(signOut()).unwrap();
      router.replace("/");
    } catch {
      // Keep the current account visible if the session could not be ended.
    }
  }

  if (status !== "succeeded" || !user || user.role !== "CUSTOMER") {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-4 text-foreground">
        <p role="status" className="text-sm text-muted-foreground">
          {status === "failed" && error?.status !== 401 ? (
            <>
              Couldn’t check your session.{" "}
              <button className="font-semibold text-accent-foreground underline" onClick={() => void dispatch(loadProfile())}>
                Retry
              </button>
            </>
          ) : "Opening your account…"}
        </p>
      </main>
    );
  }

  const navClass = "inline-flex min-h-11 items-center gap-2 rounded-md px-4 text-sm font-semibold transition hover:bg-accent hover:text-accent-foreground";

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a href="#account-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
        Skip to content
      </a>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-semibold">
            <ArrowLeft size={16} aria-hidden="true" /> yourMate
          </Link>
          <nav aria-label="Account navigation" className="flex flex-wrap items-center gap-1">
            <Link href="/account" className={navClass} aria-current={pathname === "/account" ? "page" : undefined}>
              <UserRound size={16} aria-hidden="true" /> Overview
            </Link>
            <Link href="/account/orders" className={navClass} aria-current={pathname.startsWith("/account/orders") ? "page" : undefined}>
              <Package size={16} aria-hidden="true" /> Orders
            </Link>
            <Link href="/account/tickets" className={navClass} aria-current={pathname.startsWith("/account/tickets") ? "page" : undefined}>
              <MessageSquareText size={16} aria-hidden="true" /> Support
            </Link>
            <button type="button" onClick={() => void logout()} className={navClass}>
              <LogOut size={16} aria-hidden="true" /> Sign out
            </button>
          </nav>
        </div>
      </header>
      <main id="account-content" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
    </div>
  );
}