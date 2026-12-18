"use client";

import { ArrowRight, MapPin, Package, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { EmptyState, actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { ConfirmModal } from "@/components/shared/confirmation-modal";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { loadOrders } from "@/features/orders/slice";
import { beginMfaSetup, confirmMfaEnable, loadProfile, turnOffMfa } from "@/features/auth/slice";
import { listAddresses, updateProfile, upsertAddress } from "@/features/auth/api";
import type { AddressDto, AddressInput, PublicUser } from "@/features/auth/types";
import { checkoutAddressSchema } from "@/features/checkout/schemas";
import {
  apiFieldErrors,
  groupFieldErrors,
  stripBodyPrefix,
  zodIssuesToFieldErrors,
  type GroupedFieldErrors,
} from "@/lib/validation/field-errors";
import { formatMoney } from "@/lib/money";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

const inputClass = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground";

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
        <ProfileCard user={user} />

        <AddressCard />

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-widest text-accent-foreground uppercase">Security</p>
              <h2 className="mt-1 font-display text-2xl">Two-factor</h2>
            </div>
            <ShieldCheck size={22} className="text-accent-foreground" aria-hidden="true" />
          </div>
          <MfaManager enabled={user?.mfaEnabled ?? false} />
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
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
 * Editable first/last name form. Email is immutable, so it is shown read-only.
 * Saving calls `updateProfile` and refreshes the signed-in user from the server.
 */
function ProfileCard({ user }: { user: PublicUser | null }) {
  const dispatch = useAppDispatch();
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [errors, setErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  // Keep the inputs in sync when the signed-in user changes (e.g. after a save).
  useEffect(() => {
    setFirstName(user?.firstName ?? "");
    setLastName(user?.lastName ?? "");
  }, [user]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({ byField: {}, summary: [] });
    setSaved(false);
    setBusy(true);
    try {
      await updateProfile({ firstName: firstName.trim(), lastName: lastName.trim() });
      setSaved(true);
      await dispatch(loadProfile()).unwrap();
    } catch (err) {
      setErrors(groupServerErrors(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="mb-4 grid size-10 place-items-center rounded-md bg-accent text-accent-foreground">
        <UserRound size={19} aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold">Profile</h2>
      <form onSubmit={save} noValidate className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            First name
            <input
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              className={inputClass}
              maxLength={100}
              required
              aria-invalid={Boolean(errors.byField.firstName)}
            />
            {errors.byField.firstName && (
              <span role="alert" className="text-xs font-normal text-destructive">{errors.byField.firstName}</span>
            )}
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Last name
            <input
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              className={inputClass}
              maxLength={100}
              required
              aria-invalid={Boolean(errors.byField.lastName)}
            />
            {errors.byField.lastName && (
              <span role="alert" className="text-xs font-normal text-destructive">{errors.byField.lastName}</span>
            )}
          </label>
        </div>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Email
          <input
            value={user?.email ?? ""}
            readOnly
            aria-readonly="true"
            className={`${inputClass} text-muted-foreground`}
          />
          <span className="text-xs font-normal text-muted-foreground">Email can’t be changed</span>
        </label>
        {errors.summary.length > 0 && (
          <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive">
            {errors.summary.map((message) => <li key={message}>{message}</li>)}
          </ul>
        )}
        {saved && <p role="status" className="text-sm text-accent-foreground">Profile updated.</p>}
        <button type="submit" className={actionClass} disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </form>
    </section>
  );
}

type AddressForm = {
  fullName: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
};

const ADDRESS_FIELDS: { name: keyof AddressForm; label: string; placeholder?: string; maxLength?: number; required?: boolean }[] = [
  { name: "fullName", label: "Full name", maxLength: 160, required: true },
  { name: "line1", label: "Address", maxLength: 200, required: true },
  { name: "line2", label: "Address line 2 (optional)", maxLength: 200 },
  { name: "city", label: "City", maxLength: 100, required: true },
  { name: "state", label: "State or region", maxLength: 100, required: true },
  { name: "postalCode", label: "Postal code", maxLength: 24, required: true },
  { name: "country", label: "Country code", placeholder: "US", maxLength: 2, required: true },
  { name: "phone", label: "Phone (optional)", maxLength: 32 },
];

/**
 * The customer's saved shipping address. Shows the stored address (if any) and
 * an add/edit form using the same fields as checkout.
 */
function AddressCard() {
  const [address, setAddress] = useState<AddressDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState<AddressForm>({
    fullName: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
    phone: "",
  });
  const [errors, setErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      const result = await listAddresses();
      const stored = result.items[0] ?? null;
      setAddress(stored);
      if (stored) {
        setForm({
          fullName: stored.fullName,
          line1: stored.line1,
          line2: stored.line2 ?? "",
          city: stored.city,
          state: stored.state,
          postalCode: stored.postalCode,
          country: stored.country,
          phone: stored.phone ?? "",
        });
      }
    } catch (err) {
      setLoadError(
        typeof err === "object" && err !== null && "detail" in err && typeof err.detail === "string"
          ? err.detail
          : "We couldn't load your shipping address. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function setField(name: keyof AddressForm, value: string) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({ byField: {}, summary: [] });
    setSaved(false);
    const input: AddressInput = {
      fullName: form.fullName.trim(),
      line1: form.line1.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      country: form.country.trim().toUpperCase(),
      ...(form.line2.trim() ? { line2: form.line2.trim() } : {}),
      ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
    };
    const parsed = checkoutAddressSchema.safeParse(input);
    if (!parsed.success) {
      setErrors(groupFieldErrors(zodIssuesToFieldErrors(parsed.error)));
      return;
    }
    setBusy(true);
    try {
      await upsertAddress(parsed.data as AddressInput);
      setSaved(true);
      await load();
    } catch (err) {
      setErrors(groupServerErrors(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
      <div className="mb-4 grid size-10 place-items-center rounded-md bg-accent text-accent-foreground">
        <MapPin size={19} aria-hidden="true" />
      </div>
      <h2 className="text-base font-semibold">Shipping address</h2>
      <p className="mt-1 text-xs text-muted-foreground">This address is used as your shipping address.</p>

      {loading ? (
        <div role="status" aria-label="Loading shipping address" className="mt-4 space-y-3">
          <Skeleton className="h-12" />
          <Skeleton className="h-24" />
        </div>
      ) : loadError ? (
        <div className="mt-4">
          <EmptyState
            variant="error"
            title="Address unavailable"
            description={loadError}
            action={<button type="button" className={actionClass} onClick={() => void load()}>Retry</button>}
          />
        </div>
      ) : (
        <>
          {address && (
            <div className="mt-4 rounded-xl border border-border bg-background p-3 text-sm">
              <p className="font-semibold">{address.fullName}</p>
              <p className="mt-1 text-muted-foreground">
                {address.line1}{address.line2 ? `, ${address.line2}` : ""}
              </p>
              <p className="text-muted-foreground">{address.city}, {address.state} {address.postalCode}</p>
              <p className="text-muted-foreground">{address.country}{address.phone ? ` · ${address.phone}` : ""}</p>
            </div>
          )}

          <form onSubmit={save} noValidate className="mt-4 space-y-3">
            <div className="grid gap-4 sm:grid-cols-2">
              {ADDRESS_FIELDS.map((field) => {
                const error = errors.byField[field.name];
                return (
                  <label key={field.name} className="flex flex-col gap-1 text-sm font-semibold">
                    {field.label}
                    <input
                      value={form[field.name]}
                      onChange={(event) => setField(field.name, event.target.value)}
                      className={inputClass}
                      placeholder={field.placeholder}
                      maxLength={field.maxLength}
                      required={field.required}
                      aria-invalid={Boolean(error)}
                    />
                    {error && <span role="alert" className="text-xs font-normal text-destructive">{error}</span>}
                  </label>
                );
              })}
            </div>
            {errors.summary.length > 0 && (
              <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive">
                {errors.summary.map((message) => <li key={message}>{message}</li>)}
              </ul>
            )}
            {saved && <p role="status" className="text-sm text-accent-foreground">Address saved.</p>}
            <button type="submit" className={actionClass} disabled={busy}>
              {busy ? "Saving…" : address ? "Update address" : "Save address"}
            </button>
          </form>
        </>
      )}
    </section>
  );
}

/**
 * Two-factor enrollment and teardown. The TOTP secret is shown once as text so
 * the user can add it to any authenticator; the recovery codes are shown once
 * at activation and cannot be retrieved again. Turning two-factor off requires
 * the password and a confirmation step.
 */
function MfaManager({ enabled }: { enabled: boolean }) {
  const dispatch = useAppDispatch();
  const [stage, setStage] = useState<"idle" | "setup">("idle");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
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

  async function confirmDisable() {
    setDisableErrors({ byField: {}, summary: [] });
    if (!password) {
      setDisableErrors({ byField: { password: "Enter your password." }, summary: ["Enter your password."] });
      return;
    }
    setBusy(true);
    try {
      await dispatch(turnOffMfa(password)).unwrap();
      setPassword("");
      setConfirmOpen(false);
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
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Two-factor authentication is <strong className="text-card-foreground">active</strong>. Enter
            your password to turn it off.
          </p>
          <button type="button" className={outlineActionClass} onClick={() => setConfirmOpen(true)} disabled={busy}>
            Turn off two-factor
          </button>

          <ConfirmModal
            open={confirmOpen}
            tone="destructive"
            title="Turn off two-factor?"
            description="Your authenticator will stop working for this account."
            confirmLabel="Turn off two-factor"
            loading={busy}
            onClose={() => setConfirmOpen(false)}
            onConfirm={() => void confirmDisable()}
          >
            <div className="mt-4 space-y-3">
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
            </div>
          </ConfirmModal>
        </div>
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
