"use client";

import { PackageCheck, ShoppingBag, ShieldCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signInDemo } from "@/features/auth/slice";
import type { DemoRole } from "@/features/auth/types";
import { useAppDispatch } from "@/store/hooks";
import { Spinner } from "@/components/shared/spinner";

function errorDetail(value: unknown): string {
  if (typeof value === "object" && value !== null && "detail" in value && typeof value.detail === "string") {
    return value.detail;
  }
  return "We couldn’t start the quick sign-in. Please try again.";
}

const roleCards: { role: DemoRole; title: string; subtitle: string; Icon: typeof ShoppingBag; color: string }[] = [
  {
    role: "CUSTOMER",
    title: "Customer",
    subtitle: "Browse, add to cart, and check out as a shopper.",
    Icon: ShoppingBag,
    color: "bg-emerald-100 text-emerald-700",
  },
  {
    role: "STAFF",
    title: "Staff",
    subtitle: "Open the order desk and manage incoming orders.",
    Icon: PackageCheck,
    color: "bg-blue-100 text-blue-700",
  },
  {
    role: "ADMIN",
    title: "Admin",
    subtitle: "Access the admin dashboard for order management.",
    Icon: ShieldCheck,
    color: "bg-purple-100 text-purple-700",
  },
];

export function DemoLoginModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<DemoRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<DemoRole | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setError(null);
      setPending(null);
      dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handlePick(role: DemoRole) {
    setError(null);
    setPending(role);
    try {
      await dispatch(signInDemo(role)).unwrap();
      router.replace(role === "CUSTOMER" ? "/account" : "/admin");
    } catch (err) {
      setError(errorDetail(err));
      setPending(null);
    }
  }

  // When a role card is clicked, ask for confirmation first (show the confirm
  // modal). Only after the user confirms do we actually sign in.
  function handleRoleClick(role: DemoRole) {
    setSelectedRole(role);
    setShowConfirmModal(true);
  }

  async function handleConfirmRole() {
    if (!selectedRole) return;
    setShowConfirmModal(false);
    await handlePick(selectedRole);
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      aria-labelledby="demo-login-title"
      className="m-auto max-w-md bg-transparent p-0 backdrop:bg-black/60"
    >
      <div className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-(--shadow) sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="demo-login-title" className="font-display text-2xl tracking-tight">
              Quick sign in
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a role to continue. No password needed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick sign in"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-accent/5 hover:text-foreground"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-destructive/40 p-3 text-sm text-destructive">
            {error}
            <br />
            No data is persisted after this session.
          </p>
        )}

        <div className="mt-4 grid gap-3">
          {roleCards.map(({ role, title, subtitle, Icon, color }) => {
            const isPending = pending === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => handleRoleClick(role)}
                disabled={pending !== null}
                className="flex w-full items-start gap-3 rounded-2xl border border-border bg-card p-4 text-left transition hover:bg-accent/5 disabled:cursor-wait disabled:opacity-60"
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}>
                  {isPending ? <Spinner size={16} /> : <Icon size={18} aria-hidden="true" />}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-foreground">
                    {isPending ? (
                      <span className="inline-flex items-center gap-2">
                        <Spinner size={16} /> Please wait…
                      </span>
                    ) : (
                      title
                    )}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">{subtitle}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Confirmation modal shown before signing in with a chosen role */}
      {showConfirmModal && selectedRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/60" onClick={() => setShowConfirmModal(false)} />
          <div className="relative w-full max-w-md rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-(--shadow)">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-xl tracking-tight">Confirm sign in</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Sign in as <strong className="text-foreground">{selectedRole.replace(/_/g, " ").toLowerCase()}</strong>? This will start a session for that role.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                aria-label="Close confirmation"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-accent/5 hover:text-foreground"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-semibold text-foreground transition hover:bg-accent/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRole()}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary-hover"
              >
                Sign in as {selectedRole.replace(/_/g, " ").toLowerCase()}
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
