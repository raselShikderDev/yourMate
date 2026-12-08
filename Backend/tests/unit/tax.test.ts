import { describe, expect, it } from "vitest";
import { computeTaxCents, roundTaxCents } from "../../src/modules/checkout/tax.js";

describe("tax calculation", () => {
  it("charges no tax on a zero subtotal", () => {
    expect(computeTaxCents(0, "US")).toBe(0);
  });

  it("computes US sales tax on the subtotal at the configured rate", () => {
    // A 1,000-cent subtotal at a 7.25% US rate -> 72.5 -> rounds to 73.
    expect(computeTaxCents(1_000, "US")).toBe(73);
  });

  it("applies no tax to international destinations", () => {
    expect(computeTaxCents(1_000, "GB")).toBe(0);
    expect(computeTaxCents(5_000, "CA")).toBe(0);
  });

  it("rounds half up on fractional cents and keeps integers", () => {
    expect(roundTaxCents(1_000 * 0.0725)).toBe(73); // 72.5 -> 73
    expect(roundTaxCents(1_000 * 0.07)).toBe(70); // exact
    expect(roundTaxCents(333 * 0.0725)).toBe(24); // 24.1425 -> 24
  });

  it("tax scales roughly with subtotal (rounding aside)", () => {
    const one = computeTaxCents(1_000, "US");
    const two = computeTaxCents(2_000, "US");
    expect(two).toBeGreaterThanOrEqual(one * 2 - 1);
    expect(two).toBeLessThanOrEqual(one * 2 + 1);
  });
});
