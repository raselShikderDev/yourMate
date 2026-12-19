"use client";

import {
  ArrowLeft,
  BarChart3,
  ClipboardList,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  ScrollText,
  Settings,
  ShieldCheck,
  Tags,
  TicketPercent,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { type Role } from "@/features/auth/types";
import { roleLabel } from "@/components/shared/confirmation-modal";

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
  { href: "/admin/team", label: "Team", icon: ShieldCheck, minRole: "ADMIN" },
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

function Brand({ role }: { role: Role }) {
  return (
    <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-semibold">
      <ArrowLeft size={17} aria-hidden="true" />
      yourMate
      <span className="rounded-full bg-accent px-2.5 py-1 text-xs text-accent-foreground">
        {roleLabel(role)}
      </span>
    </Link>
  );
}

type SidebarProps = {
  role: Role;
  onSignOut: () => void;
};

export function Sidebar({ role, onSignOut }: SidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    menuButtonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    drawerRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const visibleItems = NAV_ITEMS.filter((item) => roleMeets(role, item.minRole));

  const navLinks = (onNavigate: () => void) =>
    visibleItems.map((item) => {
      const Icon = item.icon;
      const active = pathname.startsWith(item.href);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={`inline-flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
            active
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          }`}
        >
          <Icon size={17} aria-hidden="true" />
          {item.label}
        </Link>
      );
    });

  const signOutButton = (
    <button
      type="button"
      onClick={() => {
        close();
        onSignOut();
      }}
      className="inline-flex w-full min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-accent hover:text-accent-foreground"
    >
      <LogOut size={17} aria-hidden="true" />
      Sign out
    </button>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-card">
        <div className="flex h-16 shrink-0 items-center border-b border-border px-6">
          <Brand role={role} />
        </div>
        <nav
          aria-label="Staff navigation"
          className="flex-1 space-y-1 overflow-y-auto p-4"
        >
          {navLinks(() => undefined)}
        </nav>
        <div className="border-t border-border p-4">{signOutButton}</div>
      </aside>

      {/* Mobile top bar */}
      <div className="flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:hidden">
        <Brand role={role} />
        <button
          ref={menuButtonRef}
          type="button"
          aria-label="Open menu"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border hover:bg-accent hover:text-accent-foreground"
        >
          <Menu size={20} aria-hidden="true" />
        </button>
      </div>

      {/* Mobile slide-in drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            aria-hidden="true"
            onClick={close}
          />
          <div
            ref={drawerRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Staff navigation"
            className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-card shadow-xl outline-none"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-6">
              <Brand role={role} />
              <button
                type="button"
                aria-label="Close menu"
                onClick={close}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border hover:bg-accent hover:text-accent-foreground"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Staff navigation" className="flex-1 space-y-1 overflow-y-auto p-4">
              {navLinks(close)}
            </nav>
            <div className="border-t border-border p-4">{signOutButton}</div>
          </div>
        </div>
      )}
    </>
  );
}
