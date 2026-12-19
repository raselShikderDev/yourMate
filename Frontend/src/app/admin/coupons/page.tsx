"use client";

import { Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { ConfirmModal } from "@/components/shared/confirmation-modal";
import { actionClass, EmptyState, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { addCoupon, editCoupon, loadCouponActivity, loadCoupons, removeCoupon } from "@/features/coupons/slice";
import type { CouponActivityDto, CouponDto, CouponScope } from "@/features/coupons/types";
import { apiFieldErrors, groupFieldErrors, stripBodyPrefix, type GroupedFieldErrors } from "@/lib/validation/field-errors";
import { formatMoney } from "@/lib/money";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

function problemDetail(error: unknown): string {
  if (typeof error === "object" && error !== null && "detail" in error && typeof error.detail === "string") {
    return error.detail;
  }
  return "That action could not be completed.";
}

/** Strip the backend's `body.` prefix so server errors land on the right field. */
function groupServerErrors(error: unknown): GroupedFieldErrors {
  const grouped = groupFieldErrors(apiFieldErrors(error));
  const byField: Record<string, string> = {};
  for (const [key, message] of Object.entries(grouped.byField)) byField[stripBodyPrefix(key)] = message;
  return { byField, summary: grouped.summary };
}

function discountLabel(coupon: CouponDto): string {
  if (coupon.percentOffBps !== null && coupon.percentOffBps !== undefined) {
    return `${(coupon.percentOffBps / 100).toFixed(coupon.percentOffBps % 100 === 0 ? 0 : 2)}% off`;
  }
  if (coupon.amountOffCents !== null && coupon.amountOffCents !== undefined) {
    return `${formatMoney(coupon.amountOffCents)} off`;
  }
  return "No discount";
}

function formatExpiry(iso: string | null): string {
  if (!iso) return "No expiry";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(iso));
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export default function AdminCouponsPage() {
  const dispatch = useAppDispatch();
  const available = useAppSelector((state) => state.coupons.available);
  const deleted = useAppSelector((state) => state.coupons.deleted);
  const mutation = useAppSelector((state) => state.coupons.mutation);
  const [scope, setScope] = useState<CouponScope>("available");
  const [creating, setCreating] = useState(false);

  const list = scope === "deleted" ? deleted : available;
  const busy = mutation.status === "loading";

  useEffect(() => {
    if (list.status === "idle") void dispatch(loadCoupons(scope));
  }, [dispatch, list.status, scope]);

  return (
    <>
      <PageHeader
        eyebrow="yourMate / promotions"
        title="Coupons"
        description="Create discount codes, track who changed what, and recover deleted codes for six months."
        action={
          scope === "available" ? (
            <button type="button" className={actionClass} onClick={() => setCreating(true)} disabled={busy}>
              <Plus size={16} aria-hidden="true" /> New coupon
            </button>
          ) : undefined
        }
      />

      <ScopeTabs scope={scope} onChange={setScope} deletedCount={deleted.data?.length ?? null} />

      {creating && scope === "available" && (
        <CreateCouponForm
          onDone={() => setCreating(false)}
          onCancel={() => setCreating(false)}
        />
      )}

      {list.status === "loading" && !list.data ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">Loading coupons</span>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-16" />
          ))}
        </div>
      ) : list.status === "failed" ? (
        <EmptyState
          variant="error"
          title="Couldn’t load coupons"
          description={list.error?.detail ?? "The coupon service could not be reached. Try again."}
          action={
            <button className={outlineActionClass} onClick={() => void dispatch(loadCoupons(scope))}>
              Retry
            </button>
          }
        />
      ) : list.data && list.data.length === 0 ? (
        <EmptyState
          title={scope === "deleted" ? "No deleted coupons" : "No coupons yet"}
          description={
            scope === "deleted"
              ? "Deleted coupons appear here for six months, then are removed automatically."
              : "Create a discount code to offer at checkout."
          }
          action={
            scope === "available" ? (
              <button type="button" className={actionClass} onClick={() => setCreating(true)} disabled={busy}>
                <Plus size={16} aria-hidden="true" /> New coupon
              </button>
            ) : (
              <button type="button" className={outlineActionClass} onClick={() => setScope("available")}>
                View available coupons
              </button>
            )
          }
        />
      ) : list.data ? (
        <section
          aria-label={scope === "deleted" ? "Deleted coupons" : "Available coupons"}
          aria-busy={list.status === "loading"}
          className="overflow-hidden rounded-2xl border border-border bg-card"
        >
          {scope === "deleted" && (
            <p className="border-b border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground sm:px-5">
              Deleted coupons are read-only and are removed automatically six months after deletion.
            </p>
          )}
          <ul className="divide-y divide-border">
            {list.data.map((coupon) => (
              <CouponRow key={coupon.id} coupon={coupon} busy={busy} readOnly={scope === "deleted"} />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );

  function CouponRow({ coupon, busy, readOnly }: { coupon: CouponDto; busy: boolean; readOnly: boolean }) {
    const [error, setError] = useState("");
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [showActivity, setShowActivity] = useState(false);
    const activity = useAppSelector((state) => state.coupons.activity[coupon.id]);

    async function toggleActive() {
      setError("");
      try {
        await dispatch(editCoupon({ id: coupon.id, active: !coupon.active })).unwrap();
      } catch (err) {
        setError(problemDetail(err));
      }
    }

    async function remove() {
      setError("");
      try {
        await dispatch(removeCoupon(coupon.id)).unwrap();
        setConfirmingDelete(false);
      } catch (err) {
        setError(problemDetail(err));
      }
    }

    function toggleActivity() {
      const next = !showActivity;
      setShowActivity(next);
      if (next && activity?.status !== "succeeded") {
        void dispatch(loadCouponActivity(coupon.id));
      }
    }

    return (
      <li className={`p-4 sm:p-5 ${readOnly ? "text-muted-foreground" : ""}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className={`font-mono text-sm font-semibold ${readOnly ? "line-through" : ""}`}>
                {coupon.code}
              </p>
              <StatusBadge tone={readOnly ? "negative" : coupon.active ? "positive" : "neutral"}>
                {readOnly ? "Deleted" : coupon.active ? "Active" : "Inactive"}
              </StatusBadge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {discountLabel(coupon)}
              {coupon.minSubtotalCents > 0 && ` · min ${formatMoney(coupon.minSubtotalCents)}`}
              {` · used ${coupon.timesRedeemed}${coupon.maxRedemptions !== null ? `/${coupon.maxRedemptions}` : ""}`}
              {` · expires ${formatExpiry(coupon.expiresAt)}`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Created {formatDate(coupon.createdAt)}
              {coupon.createdBy
                ? ` by ${coupon.createdBy.name}`
                : " (creator not recorded)"}
              {readOnly && coupon.deletedAt && ` · deleted ${formatDate(coupon.deletedAt)}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={outlineActionClass} onClick={toggleActivity}>
              {showActivity ? "Hide activity" : "Activity"}
            </button>
            {!readOnly && (
              <>
                <button type="button" className={outlineActionClass} onClick={() => void toggleActive()} disabled={busy}>
                  {coupon.active ? "Deactivate" : "Activate"}
                </button>
                <button
                  type="button"
                  className={`${outlineActionClass} text-destructive`}
                  onClick={() => setConfirmingDelete(true)}
                  disabled={busy}
                >
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
        {showActivity && (
          <ActivityPanel
            activity={activity}
            onRetry={() => void dispatch(loadCouponActivity(coupon.id))}
          />
        )}
        <ConfirmModal
          open={confirmingDelete}
          onClose={() => setConfirmingDelete(false)}
          onConfirm={() => void remove()}
          title={`Delete ${coupon.code}?`}
          description="The coupon stops accepting redemptions and moves to Deleted, where it stays read-only for six months before being removed automatically."
          confirmLabel="Delete coupon"
          tone="destructive"
          loading={busy}
        />
      </li>
    );
  }
}

function activityLabel(action: string): string {
  switch (action) {
    case "coupon.create":
      return "Created";
    case "coupon.update":
      return "Updated";
    case "coupon.deactivate":
      return "Deactivated";
    case "coupon.delete":
      return "Deleted";
    default:
      return action;
  }
}

function describeMetadata(action: string, metadata: unknown): string {
  if (action === "coupon.create") {
    const m = metadata as Record<string, unknown> | null;
    if (!m) return "";
    return `code ${String(m.code ?? "")}`;
  }
  const m = metadata as { before?: Record<string, unknown>; after?: Record<string, unknown> } | null;
  if (!m?.after) return "";
  const parts = Object.entries(m.after).map(([key, value]) => {
    if (key === "active") return `active → ${value ? "on" : "off"}`;
    if (key === "minSubtotalCents") return `min → ${formatMoney(Number(value))}`;
    if (key === "maxRedemptions") return `max redemptions → ${value ?? "unlimited"}`;
    if (key === "expiresAt") return `expires → ${value ? formatExpiry(String(value)) : "none"}`;
    return `${key} → ${String(value)}`;
  });
  return parts.join(", ");
}

function ActivityPanel({
  activity,
  onRetry,
}: {
  activity: { status: string; data: CouponActivityDto[] | null; error: { detail?: string } | null } | undefined;
  onRetry: () => void;
}) {
  if (!activity || activity.status === "loading") {
    return (
      <div role="status" className="mt-3 rounded-xl border border-border bg-muted/30 p-3">
        <span className="sr-only">Loading activity</span>
        <Skeleton className="h-8" />
      </div>
    );
  }
  if (activity.status === "failed") {
    return (
      <p role="alert" className="mt-3 text-sm text-destructive">
        Couldn’t load activity.{" "}
        <button className="font-semibold underline" onClick={onRetry}>Retry</button>
      </p>
    );
  }
  if (!activity.data || activity.data.length === 0) {
    return <p className="mt-3 text-sm text-muted-foreground">No activity recorded yet.</p>;
  }
  return (
    <ul className="mt-3 space-y-2 rounded-xl border border-border bg-muted/30 p-3">
      {activity.data.map((entry) => (
        <li key={entry.id} className="flex flex-wrap items-start justify-between gap-2 text-sm">
          <div className="min-w-0">
            <span className="font-semibold">{activityLabel(entry.action)}</span>
            {describeMetadata(entry.action, entry.metadata) && (
              <span className="text-muted-foreground"> · {describeMetadata(entry.action, entry.metadata)}</span>
            )}
            <span className="block text-xs text-muted-foreground">
              {entry.userName ?? entry.userEmail ?? "system"}
            </span>
          </div>
          <time className="text-xs text-muted-foreground">{formatDate(entry.createdAt)}</time>
        </li>
      ))}
    </ul>
  );
}

function ScopeTabs({
  scope,
  onChange,
  deletedCount,
}: {
  scope: CouponScope;
  onChange: (scope: CouponScope) => void;
  deletedCount: number | null;
}) {
  const tabs: { value: CouponScope; label: string; count: number | null }[] = [
    { value: "available", label: "Available", count: null },
    { value: "deleted", label: "Deleted", count: deletedCount },
  ];
  return (
    <div role="tablist" aria-label="Coupon scope" className="mb-5 inline-flex rounded-xl border border-border bg-card p-1">
      {tabs.map((tab) => {
        const selected = tab.value === scope;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.value)}
            className={`min-h-9 rounded-lg px-4 text-sm font-semibold transition ${
              selected ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
            {tab.count !== null && ` (${tab.count})`}
          </button>
        );
      })}
    </div>
  );
}

function CreateCouponForm({
  onDone,
  onCancel,
}: {
  onDone: () => void;
  onCancel: () => void;
}) {
  const dispatch = useAppDispatch();
  const mutation = useAppSelector((state) => state.coupons.mutation);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "amount">("percent");
  const [percentOff, setPercentOff] = useState("10");
  const [amountOff, setAmountOff] = useState("5.00");
  const [minSubtotal, setMinSubtotal] = useState("0.00");
  const [maxRedemptions, setMaxRedemptions] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [errors, setErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });
  const busy = mutation.status === "loading";

  const fieldError = (key: string) => errors.byField[key] ?? "";

  function clearErrors() {
    setErrors({ byField: {}, summary: [] });
  }

  function setFieldError(key: string, message: string) {
    setErrors({ byField: { [key]: message }, summary: [message] });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearErrors();

    const trimmedCode = code.trim();
    if (!trimmedCode) {
      setFieldError("code", "Coupon code is required.");
      return;
    }
    if (trimmedCode.length > 40) {
      setFieldError("code", "Coupon code must be 40 characters or fewer.");
      return;
    }

    const minCents = Math.round(parseFloat(minSubtotal || "0") * 100);
    if (Number.isNaN(minCents) || minCents < 0) {
      setFieldError("minSubtotal", "Minimum subtotal must be a non-negative amount.");
      return;
    }

    let percentOffBps: number | undefined;
    let amountOffCents: number | undefined;
    if (discountType === "percent") {
      const percent = parseFloat(percentOff);
      if (Number.isNaN(percent) || percent <= 0 || percent > 100) {
        setFieldError("percentOff", "Percent off must be between 0 and 100.");
        return;
      }
      percentOffBps = Math.round(percent * 100);
    } else {
      const amount = parseFloat(amountOff);
      if (Number.isNaN(amount) || amount <= 0) {
        setFieldError("amountOff", "Amount off must be a positive value.");
        return;
      }
      amountOffCents = Math.round(amount * 100);
    }

    let maxRedemptionsValue: number | undefined;
    if (maxRedemptions.trim()) {
      const max = parseInt(maxRedemptions, 10);
      if (Number.isNaN(max) || max < 1) {
        setFieldError("maxRedemptions", "Max redemptions must be a positive integer.");
        return;
      }
      maxRedemptionsValue = max;
    }

    const input: Parameters<typeof addCoupon>[0] = {
      code: trimmedCode.toUpperCase(),
      minSubtotalCents: minCents,
      active: true,
      ...(percentOffBps !== undefined ? { percentOffBps } : {}),
      ...(amountOffCents !== undefined ? { amountOffCents } : {}),
      ...(maxRedemptionsValue !== undefined ? { maxRedemptions: maxRedemptionsValue } : {}),
    };

    if (expiresAt) {
      input.expiresAt = new Date(expiresAt).toISOString();
    }

    try {
      await dispatch(addCoupon(input)).unwrap();
      onDone();
    } catch (err) {
      const grouped = groupServerErrors(err);
      setErrors(grouped.byField && Object.keys(grouped.byField).length
        ? grouped
        : { byField: {}, summary: [problemDetail(err)] });
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mb-6 space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-base font-semibold">Create a coupon</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Code
          <input
            className="min-h-11 rounded-xl border border-border bg-background px-3 font-mono text-sm"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="SUMMER20"
            maxLength={40}
            required
            aria-invalid={Boolean(fieldError("code"))}
          />
          {fieldError("code") && (
            <span role="alert" className="text-xs font-normal text-destructive">{fieldError("code")}</span>
          )}
        </label>

        <label className="flex flex-col gap-1 text-sm font-semibold">
          Discount type
          <select
            className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as "percent" | "amount")}
          >
            <option value="percent">Percent off</option>
            <option value="amount">Fixed amount off</option>
          </select>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {discountType === "percent" ? (
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Percent off
            <input
              type="number"
              step="0.01"
              min="0.01"
              max="100"
              className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
              value={percentOff}
              onChange={(e) => setPercentOff(e.target.value)}
              required
              aria-invalid={Boolean(fieldError("percentOff"))}
            />
            {fieldError("percentOff") && (
              <span role="alert" className="text-xs font-normal text-destructive">{fieldError("percentOff")}</span>
            )}
          </label>
        ) : (
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Amount off (USD)
            <input
              type="number"
              step="0.01"
              min="0.01"
              className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
              value={amountOff}
              onChange={(e) => setAmountOff(e.target.value)}
              required
              aria-invalid={Boolean(fieldError("amountOff"))}
            />
            {fieldError("amountOff") && (
              <span role="alert" className="text-xs font-normal text-destructive">{fieldError("amountOff")}</span>
            )}
          </label>
        )}

        <label className="flex flex-col gap-1 text-sm font-semibold">
          Minimum subtotal (USD)
          <input
            type="number"
            step="0.01"
            min="0"
            className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
            value={minSubtotal}
            onChange={(e) => setMinSubtotal(e.target.value)}
            aria-invalid={Boolean(fieldError("minSubtotal"))}
          />
          {fieldError("minSubtotal") && (
            <span role="alert" className="text-xs font-normal text-destructive">{fieldError("minSubtotal")}</span>
          )}
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Max redemptions (optional)
          <input
            type="number"
            min="1"
            className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
            value={maxRedemptions}
            onChange={(e) => setMaxRedemptions(e.target.value)}
            placeholder="Unlimited"
            aria-invalid={Boolean(fieldError("maxRedemptions"))}
          />
          {fieldError("maxRedemptions") && (
            <span role="alert" className="text-xs font-normal text-destructive">{fieldError("maxRedemptions")}</span>
          )}
        </label>

        <label className="flex flex-col gap-1 text-sm font-semibold">
          Expires at (optional)
          <input
            type="date"
            className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </label>
      </div>

      {errors.summary.length > 0 && (
        <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive">
          {errors.summary.map((message) => <li key={message}>{message}</li>)}
        </ul>
      )}

      <div className="flex gap-3">
        <button type="submit" className={actionClass} disabled={busy}>
          {busy ? "Creating…" : "Create coupon"}
        </button>
        <button type="button" className={outlineActionClass} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}
