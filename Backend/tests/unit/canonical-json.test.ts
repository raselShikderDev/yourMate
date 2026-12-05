import { describe, expect, it } from "vitest";
import { canonicalJson, hashCanonicalJson } from "../../src/lib/canonical-json.js";

describe("checkout request hashing", () => {
  it("ignores object key order, including inside nested objects", () => {
    expect(hashCanonicalJson({ shipping: "standard", address: { line: "8 Oak", city: "Austin" } }))
      .toBe(hashCanonicalJson({ address: { city: "Austin", line: "8 Oak" }, shipping: "standard" }));
  });

  it("preserves array order and submitted string values", () => {
    expect(hashCanonicalJson([1, 2])).not.toBe(hashCanonicalJson([2, 1]));
    expect(hashCanonicalJson("A ")).not.toBe(hashCanonicalJson("A"));
  });

  it("rejects values outside JSON", () => {
    expect(() => canonicalJson({ omitted: undefined })).toThrow(TypeError);
    expect(() => canonicalJson(Number.NaN)).toThrow(TypeError);
  });
});