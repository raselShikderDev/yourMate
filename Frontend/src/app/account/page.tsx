"use client";

import { ArrowRight, Package, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { EmptyState, actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { loadOrders } from "@/features/orders/slice";
import { beginMfaSetup, confirmMfaEnable, turnOffMfa } from "@/features/auth/slice";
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

export default function AccountPage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.data);
  const orders = useAppSelector((state) => state.orders.list);

  useEffect(() => {
    if (orders.status === "idle") void dispatch(loadOrders({ page: 1, pageSize: 3 }));
  }, [dispatch, orders.status]);

  return (
    <>
      <PageHeader
        eyebrow="Your account"
        title={`Hello, ${user?.firstName ?? "there"}.`}
        description="Your details and recent purchases, together in one place."
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow) sm:p-6">
          <div className="mb-4 grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
            <UserRound size={19} aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold">Profile</h2>
          <p className="mt-3 font-medium">{user?.firstName} {user?.lastName}</p>
          <p className="mt-1 break-all text-sm text-muted-foreground">{user?.email}</p>
          <p className="mt-5 text-xs text-muted-foreground">
            Profile editing is not available in this build.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow) sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-widest text-accent-foreground uppercase">Security</p>
              <h2 className="mt-1 font-display text-2xl">Two-factor</h2>
            </div>
            <ShieldCheck size={22} className="text-accent-foreground" aria-hidden="true" />
          </div>
          <MfaManager enabled={user?.mfaEnabled ?? false} />
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow) sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-widest text-accent-foreground uppercase">Activity</p>
              <h2 className="mt-1 font-display text-2xl">Recent orders</h2>
            </div>
            <Package size={22} className="text-accent-foreground" aria-hidden="true" />
          </div>

          {orders.status === "loading" && !orders.data ? (
            <div role="status" aria-label="Loading recent orders" className="space-y-3">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : orders.status === "failed" && !orders.data ? (
            <EmptyState
              variant="error"
              title="Orders unavailable"
              description={orders.error?.detail ?? "Try loading your orders again."}
              action={<button type="button" className={actionClass} onClick={() => void dispatch(loadOrders({ page: 1, pageSize: 3 }))}>Retry</button>}
            />
          ) : orders.data?.items.length ? (
            <>
              <ul className="divide-y divide-border">
                {orders.data.items.slice(0, 3).map((order) => (
                  <li key={order.id}>
                    <Link
                      href={`/account/orders/${encodeURIComponent(order.orderNumber)}`}
                      className="flex min-h-16 items-center justify-between gap-3 py-3 hover:text-accent-foreground"
                    >
                      <span>
                        <strong className="block text-sm">{order.orderNumber}</strong>
                        <span className="text-xs text-muted-foreground">{order.status} · {new Date(order.createdAt).toLocaleDateString("en-US")}</span>
                      </span>
                      <span className="text-sm font-semibold tabular-nums">{formatMoney(order.totalCents)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/account/orders" className={`${outlineActionClass} mt-5`}>
                All orders <ArrowRight size={16} className="ml-2" aria-hidden="true" />
              </Link>
            </>
          ) : (
            <EmptyState
              title="No orders yet"
              description="When you place an order, you’ll find it here."
              action={<Link href="/products" className={actionClass}>Browse products</Link>}
            />
          )}
        </section>
      </div>
    </>
  );
}

/**
 * Two-factor enrollment and teardown. The TOTP secret is shown once as text so
 * the user can add it to any authenticator; the recovery codes are shown once
 * at activation and cannot be retrieved again.
 */
function MfaManager({ enabled }: { enabled: boolean }) {
  const dispatch = useAppDispatch();
  const [stage, setStage] = useState<"idle" | "setup">("idle");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [activateErrors, setActivateErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });
  const [disableErrors, setDisableErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });
  const [busy, setBusy] = useState(false);

  async function startSetup() {
    setBusy(true);
    setActivateErrors({ byField: {}, summary: [] });
    setDisableErrors({ byField: {}, summary: [] });
    try {
      const result = await dispatch(beginMfaSetup()).unwrap();
      setSecret(result);
      setStage("setup");
    } catch (err) {
      setActivateErrors({ byField: {}, summary: [problemDetail(err)] });
    } finally {
      setBusy(false);
    }
  }

  async function activate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActivateErrors({ byField: {}, summary: [] });
    if (!code.trim()) {
      setActivateErrors({ byField: { code: "Enter a 6-digit code." }, summary: ["Enter a 6-digit code."] });
      return;
    }
    if (!/^\d{6}$/.test(code.trim())) {
      setActivateErrors({ byField: { code: "Enter a 6-digit code." }, summary: ["Enter a 6-digit code."] });
      return;
    }
    setBusy(true);
    try {
      const result = await dispatch(confirmMfaEnable(code.trim())).unwrap();
      setRecoveryCodes(result.recoveryCodes);
      setStage("idle");
      setCode("");
      setSecret("");
    } catch (err) {
      const grouped = groupServerErrors(err);
      setActivateErrors(grouped.byField && Object.keys(grouped.byField).length
        ? grouped
        : { byField: {}, summary: [problemDetail(err)] });
    } finally {
      setBusy(false);
    }
  }

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDisableErrors({ byField: {}, summary: [] });
    if (!password) {
      setDisableErrors({ byField: { password: "Enter your password." }, summary: ["Enter your password."] });
      return;
    }
    setBusy(true);
    try {
      await dispatch(turnOffMfa(password)).unwrap();
      setPassword("");
    } catch (err) {
      const grouped = groupServerErrors(err);
      setDisableErrors(grouped.byField && Object.keys(grouped.byField).length
        ? grouped
        : { byField: {}, summary: [problemDetail(err)] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {recoveryCodes && (
        <div className="mb-4 rounded-xl border border-border bg-background p-3">
          <p className="text-sm font-semibold">Save your recovery codes now</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Each code works once if you lose your authenticator. They cannot be shown again.
          </p>
          <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-3">
            {recoveryCodes.map((value) => (
              <li key={value}>{value}</li>
            ))}
          </ul>
          <button
            type="button"
            className={`${outlineActionClass} mt-3`}
            onClick={() => setRecoveryCodes(null)}
          >
            I’ve saved them
          </button>
        </div>
      )}

      {enabled ? (
        <form onSubmit={disable} noValidate className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Two-factor authentication is <strong className="text-card-foreground">active</strong>. Enter
            your password to turn it off.
          </p>
          <label htmlFor="mfa-disable-password" className="sr-only">
            Current password
          </label>
          <input
            id="mfa-disable-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Current password"
            className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
            required
            aria-invalid={Boolean(disableErrors.byField.password)}
          />
          {disableErrors.byField.password && (
            <p role="alert" className="text-xs text-destructive">{disableErrors.byField.password}</p>
          )}
          {disableErrors.summary.length > 0 && (
            <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive">
              {disableErrors.summary.map((message) => <li key={message}>{message}</li>)}
            </ul>
          )}
          <button type="submit" className={outlineActionClass} disabled={busy || !password}>
            {busy ? "Disabling…" : "Turn off two-factor"}
          </button>
        </form>
      ) : stage === "setup" ? (
        <form onSubmit={activate} noValidate className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Add this secret to your authenticator app, then enter the current 6-digit code.
          </p>
          <p className="break-all rounded-xl border border-border bg-background p-3 font-mono text-sm">
            {secret}
          </p>
          <label htmlFor="mfa-activate-code" className="sr-only">
            6-digit code
          </label>
          <input
            id="mfa-activate-code"
            inputMode="text"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="6-digit code"
            className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm"
            required
            aria-invalid={Boolean(activateErrors.byField.code)}
          />
          {activateErrors.byField.code && (
            <p role="alert" className="text-xs text-destructive">{activateErrors.byField.code}</p>
          )}
          {activateErrors.summary.length > 0 && (
            <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive">
              {activateErrors.summary.map((message) => <li key={message}>{message}</li>)}
            </ul>
          )}
          <button type="submit" className={actionClass} disabled={busy || !code.trim()}>
            {busy ? "Verifying…" : "Activate two-factor"}
          </button>
        </form>
      ) : (
        <div>
          <p className="text-sm text-muted-foreground">
            Two-factor is <strong className="text-card-foreground">off</strong>. Add an authenticator
            for extra security on sign-in.
          </p>
          <button type="button" className={`${actionClass} mt-3`} onClick={() => void startSetup()} disabled={busy}>
            {busy ? "Generating…" : "Set up two-factor"}
          </button>
        </div>
      )}
    </div>
  );
}