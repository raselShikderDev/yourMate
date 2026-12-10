"use client";

import { useEffect, useState, type FormEvent } from "react";
import { actionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { getSettings, updateSettings, type StoreSettings } from "@/features/reporting/api";

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-card-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";
const labelClass = "flex flex-col gap-1 text-sm font-semibold";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [storeName, setStoreName] = useState("");
  const [taxPercent, setTaxPercent] = useState("");
  const [shippingStandard, setShippingStandard] = useState("");
  const [shippingExpress, setShippingExpress] = useState("");

  useEffect(() => {
    getSettings()
      .then((data) => {
        setSettings(data);
        setStoreName(data.storeName);
        // Display tax as a percentage for readability; store as bps.
        setTaxPercent((data.taxRateBps / 100).toString());
        setShippingStandard((data.shippingStandardCents / 100).toString());
        setShippingExpress((data.shippingExpressCents / 100).toString());
      })
      .catch(() => setError("Couldn't load settings."))
      .finally(() => setLoading(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const percent = parseFloat(taxPercent);
      if (Number.isNaN(percent) || percent < 0 || percent > 100) throw new Error("Tax rate must be between 0 and 100.");
      const std = Math.round(parseFloat(shippingStandard) * 100);
      const exp = Math.round(parseFloat(shippingExpress) * 100);
      if (Number.isNaN(std) || std < 0 || Number.isNaN(exp) || exp < 0) throw new Error("Shipping rates must be non-negative amounts.");

      const updated = await updateSettings({
        storeName: storeName.trim(),
        taxRateBps: Math.round(percent * 100),
        shippingStandardCents: std,
        shippingExpressCents: exp,
      });
      setSettings(updated);
      setNotice("Settings saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't save settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="yourMate / configuration"
        title="Settings"
        description="Store name, tax rate, and shipping rates. Changes apply to new checkouts."
      />

      {notice && <p role="status" className="mb-4 rounded-xl border border-border bg-card p-3 text-sm">{notice}</p>}
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

      {loading && !settings ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading settings</span>
          <Skeleton className="h-64" />
        </div>
      ) : settings ? (
        <form onSubmit={submit} className="max-w-2xl space-y-4 rounded-2xl border border-border bg-card p-5">
          <label className={labelClass}>
            Store name
            <input className={fieldClass} value={storeName} required onChange={(e) => setStoreName(e.target.value)} />
          </label>
          <label className={labelClass}>
            Tax rate (%)
            <input className={fieldClass} type="number" step="0.01" min="0" max="100" value={taxPercent} required onChange={(e) => setTaxPercent(e.target.value)} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Standard shipping (USD)
              <input className={fieldClass} type="number" step="0.01" min="0" value={shippingStandard} required onChange={(e) => setShippingStandard(e.target.value)} />
            </label>
            <label className={labelClass}>
              Express shipping (USD)
              <input className={fieldClass} type="number" step="0.01" min="0" value={shippingExpress} required onChange={(e) => setShippingExpress(e.target.value)} />
            </label>
          </div>
          <button type="submit" className={actionClass} disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
        </form>
      ) : null}
    </>
  );
}
