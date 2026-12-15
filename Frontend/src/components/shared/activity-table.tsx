import { formatMoney } from "@/lib/money";

export type ActivityRow = {
  id: string;
  createdAt: string;
  action: string;
  actor: { firstName: string; lastName: string; email: string } | null;
  before: unknown;
  after: unknown;
  note: string | null;
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  active: "Active",
  archived: "Archived",
};

/** Human-readable value for a scalar (money, percent, status, date, count). */
function formatValue(key: string | null, value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value === "number") {
    if (key === "priceCents") return formatMoney(value);
    if (key === "offerPercent") return `${value}%`;
    return String(value);
  }
  if (key === "status" && typeof value === "string") {
    return STATUS_LABELS[value.toLowerCase()] ?? value;
  }
  if (key === "offerEndsAt" && typeof value === "string" && value.length > 0) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleDateString();
  }
  return String(value);
}

/** Label a metadata key for display ("priceCents" → "Price"). */
function labelFor(key: string): string {
  const labels: Record<string, string> = {
    name: "Name",
    slug: "Slug",
    description: "Description",
    status: "Status",
    priceCents: "Price",
    sku: "SKU",
    offerPercent: "Discount",
    offerLabel: "Label",
    offerEndsAt: "Ends",
    onHand: "On-hand",
    quantity: "Quantity",
    available: "Available",
    variantSku: "Variant",
    delta: "Delta",
    isDefault: "Default",
  };
  return labels[key] ?? key.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Render a key-value record as "Field: value · Field: value". */
function recordText(record: Record<string, unknown>): string {
  return Object.entries(record)
    .map(([key, value]) => `${labelFor(key)}: ${formatValue(key, value)}`)
    .join(" · ");
}

/**
 * The "Previous" / "Current" cell content for one side of a change.
 * - Scalar before/after (inventory): renders the number.
 * - Key-value before/after (status, price, offer): renders "Field: value".
 * - Create rows (no before): the created metadata renders on the Current side.
 */
function cellText(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (isRecord(value)) return recordText(value);
  return formatValue(null, value);
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function readableAction(action: string): string {
  return action
    .replace(/^catalog\./, "")
    .replace(/^inventory\./, "")
    .replace(/\./g, " · ");
}

export function ActivityTable({ items }: { items: ActivityRow[] }) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No activity recorded for this product yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-border bg-muted/10 sticky top-0 z-10">
            <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
              Time
            </th>
            <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
              Action
            </th>
            <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
              By whom
            </th>
            <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
              Reason
            </th>
            <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
              Previous
            </th>
            <th className="text-left text-xs font-semibold text-muted-foreground px-3 py-2">
              Current
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b border-border">
              <td className="text-xs font-medium px-3 py-2 whitespace-nowrap">
                {formatTime(item.createdAt)}
              </td>
              <td className="text-xs font-medium px-3 py-2">
                {readableAction(item.action) || "—"}
              </td>
              <td className="text-xs font-medium px-3 py-2">
                {item.actor
                  ? `${item.actor.firstName} ${item.actor.lastName}`.trim()
                  : "System"}
              </td>
              <td className="text-xs font-medium px-3 py-2">
                {item.note || "—"}
              </td>
              <td className="text-xs font-medium px-3 py-2">
                {cellText(item.before)}
              </td>
              <td className="text-xs font-medium px-3 py-2">
                {cellText(item.after)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
