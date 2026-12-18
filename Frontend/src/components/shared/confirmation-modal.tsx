"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, ShoppingBag, PackageCheck, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "./spinner";

/**
 * Shared modal system for destructive / consequential actions.
 *
 * `ConfirmModal` is a generic confirmation dialog: a title, a description, a
 * Cancel and a Confirm button, with optional children rendered between the
 * description and the footer (e.g. a reason field). It replaces `window.confirm`
 * so every confirmation in the app matches the design system.
 *
 * `ReasonModal` is a `ConfirmModal` that additionally collects a mandatory
 * reason string and refuses to confirm until it is non-blank. It replaces
 * `window.prompt` for order transitions and inventory adjustments.
 */

type Tone = "default" | "destructive";

interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: Tone;
  loading?: boolean;
  children?: React.ReactNode;
}

function ModalShell({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <div className="fixed inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="relative w-full max-w-md rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-(--shadow) sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="confirm-modal-title" className="font-display text-2xl tracking-tight">
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-accent/5 hover:text-foreground"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  loading = false,
  children,
}: ConfirmModalProps) {
  return (
    <ModalShell open={open} onClose={onClose} title={title} description={description}>
      {children}
      <div className="mt-6 flex items-center justify-end gap-3">
        <Button variant="outline" onClick={onClose} disabled={loading} className="min-h-11 px-5">
          {cancelLabel}
        </Button>
        <Button
          variant={tone === "destructive" ? "destructive" : "default"}
          onClick={onConfirm}
          disabled={loading}
          className="min-h-11 px-5"
        >
          {loading ? (
            <>
              <Spinner size={16} /> Please wait…
            </>
          ) : (
            confirmLabel
          )}
        </Button>
      </div>
    </ModalShell>
  );
}

interface ReasonModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: Tone;
  loading?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
}

const reasonFieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-card-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

export function ReasonModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  loading = false,
  reasonLabel = "Reason",
  reasonPlaceholder = "Why is this action being taken?",
}: ReasonModalProps) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const missing = reason.trim().length === 0;

  useEffect(() => {
    if (open) {
      setReason("");
      setTouched(false);
    }
  }, [open]);

  const error = touched && missing;

  return (
    <ModalShell open={open} onClose={onClose} title={title} description={description}>
      <label className="mt-4 block text-sm font-semibold">
        {reasonLabel}
        <textarea
          className={`${reasonFieldClass} mt-1 min-h-20 resize-none`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          onBlur={() => setTouched(true)}
          placeholder={reasonPlaceholder}
          aria-invalid={error}
          autoFocus
        />
        {error && (
          <span role="alert" className="mt-1 block text-xs font-normal text-destructive">
            Reason is required.
          </span>
        )}
      </label>

      <div className="mt-6 flex items-center justify-end gap-3">
        <Button variant="outline" onClick={onClose} disabled={loading} className="min-h-11 px-5">
          {cancelLabel}
        </Button>
        <Button
          variant={tone === "destructive" ? "destructive" : "default"}
          onClick={() => {
            setTouched(true);
            if (missing) return;
            onConfirm(reason.trim());
          }}
          disabled={loading || missing}
          className="min-h-11 px-5"
        >
          {loading ? (
            <>
              <Spinner size={16} /> Please wait…
            </>
          ) : (
            confirmLabel
          )}
        </Button>
      </div>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------ *
 * Demo sign-in role picker
 *
 * A confirmation gate in front of the one-click demo sign-in: choosing a
 * role shows a modal asking for certainty, and each of the four roles has
 * its own colour plate so the four tiers read distinctly at a glance.
 * ------------------------------------------------------------------ */

export type DemoRoleCard = {
  role: "CUSTOMER" | "STAFF" | "ADMIN" | "SUPER_ADMIN";
  title: string;
  subtitle: string;
  Icon: typeof ShoppingBag;
  plate: string;
};

export function roleLabel(role: "CUSTOMER" | "STAFF" | "ADMIN" | "SUPER_ADMIN"): string {
  return { CUSTOMER: "Customer", STAFF: "Staff", ADMIN: "Admin", SUPER_ADMIN: "Super Admin" }[role];
}

export const DEMO_ROLE_CARDS: DemoRoleCard[] = [
  {
    role: "CUSTOMER",
    title: "Customer",
    subtitle: "Browse, add to cart, and check out as a shopper.",
    Icon: ShoppingBag,
    plate: "bg-emerald-100 text-emerald-700",
  },
  {
    role: "STAFF",
    title: "Staff",
    subtitle: "Open the order desk and manage incoming orders.",
    Icon: PackageCheck,
    plate: "bg-sky-100 text-sky-700",
  },
  {
    role: "ADMIN",
    title: "Admin",
    subtitle: "Access the admin dashboard for order management.",
    Icon: ShieldCheck,
    plate: "bg-amber-100 text-amber-700",
  },
  {
    role: "SUPER_ADMIN",
    title: "Super Admin",
    subtitle: "Full system access with superuser privileges.",
    Icon: Star,
    plate: "bg-violet-100 text-violet-700",
  },
];

export function DemoRoleConfirmModal({
  role,
  onClose,
  onConfirm,
  loading,
}: {
  role: DemoRoleCard | null;
  onClose: () => void;
  onConfirm: () => void;
  loading: boolean;
}) {
  if (!role) return null;
  return (
    <ModalShell
      open={true}
      onClose={onClose}
      title="Confirm sign in"
      description={`Sign in as ${role.title.toLowerCase()}? This will start a session for that role.`}
    >
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-border p-4">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${role.plate}`}>
          <role.Icon size={18} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block font-semibold text-foreground">{role.title}</span>
          <span className="block text-xs text-muted-foreground">{role.subtitle}</span>
        </span>
      </div>
      <div className="mt-6 flex items-center justify-end gap-3">
        <Button variant="outline" onClick={onClose} disabled={loading} className="min-h-11 px-5">
          Cancel
        </Button>
        <Button onClick={onConfirm} disabled={loading} className="min-h-11 px-5">
          {loading ? (
            <>
              <Spinner size={16} /> Please wait…
            </>
          ) : (
            `Sign in as ${role.title.toLowerCase()}`
          )}
        </Button>
      </div>
    </ModalShell>
  );
}
