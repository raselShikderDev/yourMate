"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { loadProfile, signOut } from "@/features/auth/slice";
import { isBackOfficeRole } from "@/features/auth/types";
import { Sidebar } from "@/components/admin/sidebar";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { data: user, status } = useAppSelector((state) => state.auth);
  const isLogin = usePathname() === "/admin/login";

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

      <Sidebar role={user.role} onSignOut={() => void handleSignOut()} />

      <main
        id="admin-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:pl-64"
      >
        {children}
      </main>
    </div>
  );
}
