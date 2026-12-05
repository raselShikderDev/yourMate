import { createHash } from "node:crypto";

/**
 * Serialize JSON-compatible values with object keys sorted recursively.
 * Array order and string contents are preserved.
 *
 * This is yourMate's request-hashing format, not an implementation of an
 * external canonical JSON standard.
 */
export function canonicalJson(value: unknown): string {
  const ancestors = new Set<object>();

  function serialize(current: unknown): string {
    if (current === null) return "null";

    if (typeof current === "string" || typeof current === "boolean") {
      return JSON.stringify(current);
    }

    if (typeof current === "number") {
      if (!Number.isFinite(current)) {
        throw new TypeError("Canonical JSON requires finite numbers");
      }
      return JSON.stringify(current);
    }

    if (typeof current !== "object") {
      throw new TypeError("Unsupported value in canonical JSON");
    }

    if (ancestors.has(current)) {
      throw new TypeError("Canonical JSON cannot contain cycles");
    }

    ancestors.add(current);

    try {
      if (Array.isArray(current)) {
        const values: string[] = [];

        for (let index = 0; index < current.length; index += 1) {
          if (!Object.prototype.hasOwnProperty.call(current, index)) {
            throw new TypeError("Canonical JSON cannot contain sparse arrays");
          }
          values.push(serialize(current[index]));
        }

        return `[${values.join(",")}]`;
      }

      const prototype: unknown = Object.getPrototypeOf(current);
      if (prototype !== Object.prototype && prototype !== null) {
        throw new TypeError("Canonical JSON requires plain objects");
      }

      if (Object.getOwnPropertySymbols(current).length > 0) {
        throw new TypeError("Canonical JSON cannot contain symbol keys");
      }

      const record = current as Record<string, unknown>;
      const entries = Object.keys(record)
        .sort()
        .map((key) => `${JSON.stringify(key)}:${serialize(record[key])}`);

      return `{${entries.join(",")}}`;
    } finally {
      ancestors.delete(current);
    }
  }

  return serialize(value);
}

export function hashCanonicalJson(value: unknown): string {
  return createHash("sha256")
    .update(canonicalJson(value), "utf8")
    .digest("hex");
}