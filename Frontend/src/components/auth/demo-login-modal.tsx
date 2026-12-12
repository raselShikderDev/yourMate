"use client";

import { PackageCheck, ShieldCheck, ShoppingBag, UserCog, X } from "lucide-react";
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

const roleCards: { role: DemoRole; title: string; subtitle: string; Icon: typeof ShoppingBag }[] = [
  {
    role: "SUPER_ADMIN",
    title: "Super Admin",
    subtitle: "Full access including team and role management.",
    Icon: UserCog,
  },
  {
    role: "ADMIN",
    title: "Admin",
    subtitle: "Access the admin dashboard for order management.",
    Icon: ShieldCheck,
  },
  {
    role: "CUSTOMER",
    title: "Customer",
    subtitle: "Browse, add to cart, and check out as a shopper.",
    Icon: ShoppingBag,
  },
  {
    role: "STAFF",
    title: "Staff",
    subtitle: "Open the order desk and manage incoming orders.",
    Icon: PackageCheck,
  },
];

export function DemoLoginModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<DemoRole | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          {roleCards.map(({ role, title, subtitle, Icon }) => {
            const isPending = pending === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => handlePick(role)}
                disabled={pending !== null}
                className="flex w-full items-start gap-3 rounded-2xl border border-border bg-card p-4 text-left transition hover:bg-accent/5 disabled:cursor-wait disabled:opacity-60"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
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
    </dialog>
  );
}
