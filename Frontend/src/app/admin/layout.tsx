"use client";

import { ArrowLeft, BarChart3, ClipboardList, LogOut, MessageSquareText, Package, ScrollText, Settings, ShieldCheck, Tags, TicketPercent, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ComponentType, type ReactNode } from "react";
import { loadProfile, signOut } from "@/features/auth/slice";
import { isBackOfficeRole, type Role } from "@/features/auth/types";
import { roleLabel } from "@/components/shared/confirmation-modal";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; "aria-hidden"?: boolean | "true" | "false" }>;
  /** Minimum tier that can see this link; omitted means every back-office role. */
  minRole?: Exclude<Role, "CUSTOMER">;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/tickets", label: "Tickets", icon: MessageSquareText },
  { href: "/admin/products", label: "Products", icon: Package, minRole: "ADMIN" },
  { href: "/admin/catalog", label: "Categories", icon: Tags, minRole: "ADMIN" },
  { href: "/admin/coupons", label: "Coupons", icon: TicketPercent, minRole: "ADMIN" },
  { href: "/admin/customers", label: "Customers", icon: Users, minRole: "ADMIN" },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, minRole: "ADMIN" },
  { href: "/admin/settings", label: "Settings", icon: Settings, minRole: "ADMIN" },
  { href: "/admin/audit-log", label: "Audit log", icon: ScrollText, minRole: "ADMIN" },
  { href: "/admin/team", label: "Team", icon: ShieldCheck, minRole: "SUPER_ADMIN" },
];

const ROLE_RANK: Record<Role, number> = {
  CUSTOMER: 0,
  STAFF: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
};

function roleMeets(role: Role, minRole?: Exclude<Role, "CUSTOMER">): boolean {
  if (!minRole) return true;
  return ROLE_RANK[role] >= ROLE_RANK[minRole];
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, status } = useAppSelector((state) => state.auth);
  const isLogin = pathname === "/admin/login";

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
              {roleLabel(user.role)}
            </span>
          </Link>

          <nav aria-label="Staff navigation" className="flex flex-wrap items-center gap-2">
            {NAV_ITEMS.filter((item) => roleMeets(user.role, item.minRole)).map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={pathname.startsWith(item.href) ? "page" : undefined}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold hover:bg-accent hover:text-accent-foreground"
                >
                  <Icon size={16} aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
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