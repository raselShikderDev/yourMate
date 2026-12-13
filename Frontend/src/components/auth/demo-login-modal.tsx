"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signInDemo } from "@/features/auth/slice";
import type { DemoRole } from "@/features/auth/types";
import { useAppDispatch } from "@/store/hooks";
import { Spinner } from "@/components/shared/spinner";
import { DEMO_ROLE_CARDS, DemoRoleConfirmModal, type DemoRoleCard } from "@/components/shared/confirmation-modal";

function errorDetail(value: unknown): string {
  if (typeof value === "object" && value !== null && "detail" in value && typeof value.detail === "string") {
    return value.detail;
  }
  return "We couldn’t start the quick sign-in. Please try again.";
}

export function DemoLoginModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<DemoRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<DemoRoleCard | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      setError(null);
      setPending(null);
      setConfirming(null);
      dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function signIn(role: DemoRole) {
    setError(null);
    setPending(role);
    try {
      await dispatch(signInDemo(role)).unwrap();
      router.replace(role === "CUSTOMER" ? "/account" : "/admin");
    } catch (err) {
      setError(errorDetail(err));
      setPending(null);
      setConfirming(null);
      // Re-open the role picker so the user can retry or pick another role.
      dialogRef.current?.showModal();
    }
  }

  // A role card click opens the confirmation modal; only a confirm there signs in.
  // Close the native <dialog> so the confirm modal (a fixed overlay) is not
  // hidden underneath the top-layer dialog.
  function handleRoleClick(card: DemoRoleCard) {
    setConfirming(card);
    dialogRef.current?.close();
  }

  function handleConfirmClose() {
    setConfirming(null);
    // Re-open the role picker only if we are not in the middle of signing in.
    if (pending === null) dialogRef.current?.showModal();
  }

  async function handleConfirm() {
    if (!confirming) return;
    const role = confirming.role;
    setConfirming(null);
    await signIn(role);
  }

  return (
    <>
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
            {DEMO_ROLE_CARDS.map((card) => {
              const isPending = pending === card.role;
              return (
                <button
                  key={card.role}
                  type="button"
                  onClick={() => handleRoleClick(card)}
                  disabled={pending !== null}
                  className="flex w-full items-start gap-3 rounded-2xl border border-border bg-card p-4 text-left transition hover:bg-accent/5 disabled:cursor-wait disabled:opacity-60"
                >
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${card.plate}`}>
                    {isPending ? <Spinner size={16} /> : <card.Icon size={18} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-foreground">
                      {isPending ? (
                        <span className="inline-flex items-center gap-2">
                          <Spinner size={16} /> Please wait…
                        </span>
                      ) : (
                        card.title
                      )}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">{card.subtitle}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </dialog>

      <DemoRoleConfirmModal
        role={confirming}
        onClose={handleConfirmClose}
        onConfirm={() => void handleConfirm()}
        loading={pending !== null}
      />
    </>
  );
}
