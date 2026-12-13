"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "./spinner";

export interface ConfirmationModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  onConfirm: () => void;
  confirmText: string;
  cancelText?: string;
  variant?: "default" | "destructive" | "primary";
  loading?: boolean;
  children?: React.ReactNode;
}

const roleColors = {
  CUSTOMER: "bg-emerald-100 text-emerald-700 border-emerald-200",
  STAFF: "bg-blue-100 text-blue-700 border-blue-200",
  ADMIN: "bg-purple-100 text-purple-700 border-purple-200",
  SUPER_ADMIN: "bg-amber-100 text-amber-700 border-amber-200",
} as const;

const roleIcons = {
  CUSTOMER: "🛒",
  STAFF: "👤",
  ADMIN: "👑",
  SUPER_ADMIN: "🌟",
} as const;

export function ConfirmationModal({
  open,
  onClose,
  title,
  description,
  onConfirm,
  confirmText,
  cancelText = "Cancel",
  variant = "default",
  loading = false,
  children,
}: ConfirmationModalProps) {
  if (!open) return null;

  const isDestructive = variant === "destructive";
  const isPrimary = variant === "primary";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/60 transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md transform transition-all">
        <div className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-(--shadow)">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <h3 className="font-display text-xl tracking-tight">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{description}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-accent/5 hover:text-foreground"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          {children}

          <div className="mt-6 flex items-center justify-end gap-3">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={loading}
              className="min-h-11 px-5"
            >
              {cancelText}
            </Button>
            <Button
              variant={isDestructive ? "destructive" : isPrimary ? "default" : "default"}
              onClick={onConfirm}
              disabled={loading}
              className="min-h-11 px-5"
            >
              {loading ? (
                <>
                  <Spinner size={16} className="mr-2" />
                  Please wait…
                </>
              ) : (
                confirmText
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RoleChangeModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (role: string) => void;
  selectedRole: string;
  reason?: string;
  onReasonChange?: (reason: string) => void;
}

export function RoleChangeModal({
  open,
  onClose,
  onConfirm,
  selectedRole,
  reason,
  onReasonChange,
}: RoleChangeModalProps) {
  if (!open) return null;

  const roleColor = roleColors[selectedRole as keyof typeof roleColors];
  const roleIcon = roleIcons[selectedRole as keyof typeof roleIcons];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/60 transition-opacity"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md transform transition-all">
        <div className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-(--shadow)">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <h3 className="font-display text-xl tracking-tight">
                Switch to {selectedRole} role?
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                You'll be signing in as a {selectedRole.toLowerCase()} user.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-accent/5 hover:text-foreground"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-xl border p-4">
            <span className="grid size-10 place-items-center rounded-lg text-2xl">
              {roleIcon}
            </span>
            <div>
              <span className="block font-semibold text-foreground">
                {selectedRole}
              </span>
              <span className={`block text-xs font-medium ${roleColor}`}>
                {roleColor.replace(/bg-|text-|border-/, "")} role
              </span>
            </div>
          </div>

          {onReasonChange && (
            <div className="mt-4">
              <label className="block text-sm font-semibold mb-2">
                Reason for change
              </label>
              <textarea
                className="w-full min-h-20 rounded-xl border border-border bg-background px-3 text-sm text-card-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                placeholder="Please provide a reason for this change..."
                value={reason}
                onChange={(e) => onReasonChange(e.target.value)}
              />
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-3">
            <Button
              variant="outline"
              onClick={onClose}
              className="min-h-11 px-5"
            >
              Cancel
            </Button>
            <Button
              onClick={() => onConfirm(selectedRole)}
              className="min-h-11 px-5"
            >
              Switch to {selectedRole}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}