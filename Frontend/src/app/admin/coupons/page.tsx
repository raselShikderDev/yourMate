"use client";

import { Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { addCoupon, editCoupon, loadCoupons, removeCoupon } from "@/features/coupons/slice";
import type { CouponDto } from "@/features/coupons/types";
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

export default function AdminCouponsPage() {
  const dispatch = useAppDispatch();
  const list = useAppSelector((state) => state.coupons.list);
  const mutation = useAppSelector((state) => state.coupons.mutation);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (list.status === "idle") void dispatch(loadCoupons());
  }, [dispatch, list.status]);

  const busy = mutation.status === "loading";

  return (
    <>
      <PageHeader
        eyebrow="yourMate / promotions"
        title="Coupons"
        description="Create discount codes and control how they can be redeemed."
        action={
          <button type="button" className={actionClass} onClick={() => setCreating(true)} disabled={busy}>
            <Plus size={16} aria-hidden="true" /> New coupon
          </button>
        }
      />

      {creating && (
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
        <p role="alert" className="text-sm text-destructive">
          Couldn’t load coupons.{" "}
          <button className="font-semibold underline" onClick={() => void dispatch(loadCoupons())}>Retry</button>
        </p>
      ) : list.data && list.data.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center">
          <p className="text-sm font-semibold">No coupons yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Create a discount code to offer at checkout.</p>
        </div>
      ) : list.data ? (
        <section aria-label="Coupons" aria-busy={list.status === "loading"} className="overflow-hidden rounded-2xl border border-border bg-card">
          <ul className="divide-y divide-border">
            {list.data.map((coupon) => (
              <CouponRow key={coupon.id} coupon={coupon} busy={busy} />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );

  function CouponRow({ coupon, busy }: { coupon: CouponDto; busy: boolean }) {
    const [error, setError] = useState("");

    async function toggleActive() {
      setError("");
      try {
        await dispatch(editCoupon({ id: coupon.id, active: !coupon.active })).unwrap();
      } catch (err) {
        setError(problemDetail(err));
      }
    }

    async function remove() {
      if (!window.confirm(`Delete coupon ${coupon.code}? This cannot be undone.`)) return;
      setError("");
      try {
        await dispatch(removeCoupon(coupon.id)).unwrap();
      } catch (err) {
        setError(problemDetail(err));
      }
    }

    return (
      <li className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-sm font-semibold">{coupon.code}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {discountLabel(coupon)}
              {coupon.minSubtotalCents > 0 && ` · min ${formatMoney(coupon.minSubtotalCents)}`}
              {` · used ${coupon.timesRedeemed}${coupon.maxRedemptions !== null ? `/${coupon.maxRedemptions}` : ""}`}
              {` · expires ${formatExpiry(coupon.expiresAt)}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge tone={coupon.active ? "positive" : "neutral"}>
              {coupon.active ? "Active" : "Inactive"}
            </StatusBadge>
            <button type="button" className={outlineActionClass} onClick={() => void toggleActive()} disabled={busy}>
              {coupon.active ? "Deactivate" : "Activate"}
            </button>
            <button
              type="button"
              className={`${outlineActionClass} text-destructive`}
              onClick={() => void remove()}
              disabled={busy}
            >
              Delete
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      </li>
    );
  }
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
