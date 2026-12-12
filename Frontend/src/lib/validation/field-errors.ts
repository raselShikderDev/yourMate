/**
 * Field-error utilities: turn raw validation failures (client-side Zod issues or
 * backend `invalid_params` field errors) into `FieldError[]` whose messages are
 * field-named, human-readable sentences — never a bare Zod default such as
 * "String must contain at most 100 character(s)".
 *
 * Exported API
 * ------------
 * - `zodIssuesToFieldErrors(error: z.ZodError): FieldError[]`
 *     Maps each Zod issue to a FieldError. The issue `path` is joined with "."
 *     to form `field` (e.g. ["address","state"] → "address.state"), matching the
 *     dotted names react-hook-form and HTML `name` attributes use. The human
 *     label in the message comes from the LAST path segment.
 * - `apiFieldErrors(problem: unknown): FieldError[]`
 *     Normalizes a backend problem / ApiError `invalid_params` list
 *     ([{field, message}]) into the same FieldError shape. Messages are kept
 *     verbatim (the backend already writes them per field).
 * - `groupFieldErrors(errors: FieldError[]): GroupedFieldErrors`
 *     Splits a flat list into `{ byField, summary }` for inline + summary
 *     rendering. First error per field wins; summary keeps order, deduped.
 * - `fieldLabel(key: string): string`
 *     Human label for a field key ("postalCode" → "Postal code"), with a small
 *     override map for keys that read better with a domain name.
 *
 * Types: `GroupedFieldErrors = { byField: Record<string, string>; summary: string[] }`
 */

import type { z } from "zod";
import type { FieldError } from "@/lib/api/errors";

export type GroupedFieldErrors = {
  byField: Record<string, string>;
  summary: string[];
};

/** Keys whose humanized form reads better with an explicit domain label. */
const FIELD_LABELS: Record<string, string> = {
  line1: "Address",
  line2: "Address line 2",
  fullName: "Full name",
  postalCode: "Postal code",
  shippingMethod: "Shipping method",
  couponCode: "Coupon code",
  country: "Country code",
};

/** Default Zod messages we must never surface directly. */
const ZOD_DEFAULT_MESSAGES = [
  "String must contain at most",
  "String must contain at least",
  "Number must be",
  "Required",
  "Invalid email",
  "Invalid",
];

function isDefaultZodMessage(message: string): boolean {
  return ZOD_DEFAULT_MESSAGES.some((prefix) => message.startsWith(prefix));
}

/**
 * Strip the request-source prefix the backend adds to `invalid_params` field
 * names ("body.code" → "code", "body.variants.0.sku" → "variants.0.sku").
 * Admin forms use flat field keys; the source prefix would otherwise orphan the
 * error into the summary.
 */
export function stripBodyPrefix(field: string): string {
  return field.replace(/^(body|query|params)\./, "");
}

/** "postalCode" → "Postal code", "line1" → "Line 1". */
export function fieldLabel(key: string): string {
  const override = FIELD_LABELS[key];
  if (override) return override;
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([a-zA-Z])(\d)/g, "$1 $2")
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word.toLowerCase()));
  return words.join(" ") || key;
}

function labelForPath(path: (string | number)[]): string {
  const last = path[path.length - 1];
  if (last === undefined) return "This field";
  return fieldLabel(String(last));
}

function fieldForPath(path: (string | number)[]): string {
  return path.map(String).join(".");
}

function withPeriod(message: string): string {
  return message.endsWith(".") || message.endsWith("!") || message.endsWith("?") ? message : `${message}.`;
}

/** Attach the field label to an arbitrary message as "Label: message." */
function labelPrefix(label: string, message: string): string {
  const trimmed = message.trim();
  if (!trimmed) return withPeriod(`${label} is invalid`);
  // Already names the field — don't double up.
  if (trimmed.toLowerCase().startsWith(label.toLowerCase())) return withPeriod(trimmed);
  return withPeriod(`${label}: ${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`);
}

function countNoun(type: string | undefined, count: number, fewer: boolean): string {
  if (type === "string") return fewer ? `must be ${count} characters or fewer` : `must be at least ${count} characters`;
  if (type === "array") return fewer ? `must have ${count} items or fewer` : `must have at least ${count} items`;
  if (type === "number" || type === "bigint") return fewer ? `must be ${count} or less` : `must be at least ${count}`;
  return fewer ? `must be ${count} or fewer` : `must be at least ${count}`;
}

/**
 * Rewrite one Zod issue into a field-named sentence. Handles every code the
 * checkout schema can produce: too_big, too_small, invalid_string (email/regex),
 * invalid_type (missing required), and custom (e.g. "Must not be blank").
 */
function zodIssueToFieldError(issue: z.ZodIssue): FieldError {
  const field = fieldForPath(issue.path);
  const label = labelForPath(issue.path);
  const message = rewriteZodMessage(label, issue);
  return { field, message };
}

function rewriteZodMessage(label: string, issue: z.ZodIssue): string {
  const supplied = typeof issue.message === "string" ? issue.message.trim() : "";

  switch (issue.code) {
    case "too_big": {
      const inclusive = issue.inclusive !== false;
      const bound = issue.maximum;
      if (typeof bound !== "number") break;
      if (issue.type === "string") {
        return withPeriod(`${label} ${countNoun("string", bound, true)}`);
      }
      if (!inclusive && typeof bound === "number") {
        return withPeriod(`${label} must be less than ${bound}`);
      }
      return withPeriod(`${label} ${countNoun(issue.type, bound, true)}`);
    }
    case "too_small": {
      const bound = issue.minimum;
      if (typeof bound !== "number") break;
      if (issue.type === "string" && bound <= 1) {
        return withPeriod(`${label} is required`);
      }
      const inclusive = issue.inclusive !== false;
      if (!inclusive && typeof bound === "number") {
        return withPeriod(`${label} must be greater than ${bound}`);
      }
      return withPeriod(`${label} ${countNoun(issue.type, bound, false)}`);
    }
    case "invalid_string": {
      const validation = "validation" in issue ? String(issue.validation) : "";
      if (validation === "email") return withPeriod(`${label} must be a valid email address`);
      if (validation === "url") return withPeriod(`${label} must be a valid URL`);
      if (validation === "uuid") return withPeriod(`${label} must be a valid identifier`);
      // regex and others: prefer a schema-supplied message; else a plain fallback.
      if (supplied && !isDefaultZodMessage(supplied)) return labelPrefix(label, supplied);
      if (validation === "regex") return withPeriod(`${label} is not in the expected format`);
      break;
    }
    case "invalid_type": {
      const received = "received" in issue ? String(issue.received) : "";
      if (received === "undefined" || received === "null") return withPeriod(`${label} is required`);
      const expected = "expected" in issue ? String(issue.expected) : "";
      if (expected) return withPeriod(`${label} must be ${expected}`);
      return withPeriod(`${label} is required`);
    }
    case "custom": {
      if (/must not be blank|cannot be blank|is required|blank/i.test(supplied)) {
        return withPeriod(`${label} is required`);
      }
      if (supplied && !isDefaultZodMessage(supplied)) return labelPrefix(label, supplied);
      return withPeriod(`${label} is required`);
    }
  }

  // Fallback for any code not handled above: never emit the bare Zod default.
  if (supplied && !isDefaultZodMessage(supplied)) return labelPrefix(label, supplied);
  return withPeriod(`${label} is invalid`);
}

/** Convert a ZodError into field-named FieldErrors (client-side validation). */
export function zodIssuesToFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map(zodIssueToFieldError);
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function nonblank(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function parseInvalidParams(value: unknown): FieldError[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    const item = asRecord(entry);
    const field = nonblank(item?.field) ?? nonblank(item?.name);
    const message = nonblank(item?.message) ?? nonblank(item?.reason);
    return field && message ? [{ field, message: withPeriod(message.trim()) }] : [];
  });
}

/**
 * Normalize backend `invalid_params` field errors into FieldError[]. Accepts an
 * ApiError, an ApiProblem-shaped object, or a raw problem body with
 * `invalid_params`. Messages are kept verbatim (already field-specific).
 */
export function apiFieldErrors(problem: unknown): FieldError[] {
  if (hasFieldErrors(problem)) {
    return problem.fieldErrors.map((e) => ({ field: e.field, message: withPeriod(e.message.trim()) }));
  }
  const record = asRecord(problem);
  if (!record) return [];
  return parseInvalidParams(record.invalid_params ?? record.fieldErrors);
}

function hasFieldErrors(value: unknown): value is { fieldErrors: FieldError[] } {
  return asRecord(value)?.fieldErrors !== undefined && Array.isArray((value as { fieldErrors: unknown }).fieldErrors);
}

/** Split a flat error list into per-field inline messages plus a summary list. */
export function groupFieldErrors(errors: FieldError[]): GroupedFieldErrors {
  const byField: Record<string, string> = {};
  const summary: string[] = [];
  for (const { field, message } of errors) {
    if (!field || !message) continue;
    if (!(field in byField)) byField[field] = message;
    if (!summary.includes(message)) summary.push(message);
  }
  return { byField, summary };
}
