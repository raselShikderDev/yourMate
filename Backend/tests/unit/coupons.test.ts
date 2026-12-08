import { describe, expect, it } from "vitest";
import { computeDiscountCents, validateCoupon } from "../../src/modules/coupons/discount.js";

const baseCoupon = {
  code: "SAVE10",
  percentOffBps: 1_000,
  amountOffCents: null,
  minSubtotalCents: 0,
  maxRedemptions: null,
  timesRedeemed: 0,
  expiresAt: null,
  active: true,
};

describe("coupon discount", () => {
  it("computes a percentage discount off the subtotal", () => {
    expect(computeDiscountCents({ ...baseCoupon, percentOffBps: 1_000 }, 5_000)).toBe(500);
  });

  it("computes a flat-amount discount capped at the subtotal", () => {
    expect(computeDiscountCents({ ...baseCoupon, percentOffBps: null, amountOffCents: 300 }, 5_000)).toBe(300);
    expect(computeDiscountCents({ ...baseCoupon, percentOffBps: null, amountOffCents: 9_000 }, 5_000)).toBe(5_000);
  });

  it("charges no discount when the subtotal is below the minimum", () => {
    expect(computeDiscountCents({ ...baseCoupon, minSubtotalCents: 2_000 }, 1_000)).toBe(0);
  });

  it("validateCoupon rejects an unknown code", () => {
    expect(() => validateCoupon(null, 5_000)).toThrow(/not valid/i);
  });

  it("validateCoupon rejects an inactive coupon", () => {
    expect(() => validateCoupon({ ...baseCoupon, active: false }, 5_000)).toThrow(/no longer valid/i);
  });

  it("validateCoupon rejects an expired coupon", () => {
    expect(() => validateCoupon(
      { ...baseCoupon, expiresAt: new Date(Date.now() - 1000) },
      5_000,
    )).toThrow(/expired/i);
  });

  it("validateCoupon rejects a coupon below the minimum subtotal", () => {
    expect(() => validateCoupon({ ...baseCoupon, minSubtotalCents: 2_000 }, 1_000))
      .toThrow(/minimum/i);
  });

  it("validateCoupon rejects an exhausted coupon", () => {
    expect(() => validateCoupon({ ...baseCoupon, maxRedemptions: 5, timesRedeemed: 5 }, 5_000))
      .toThrow(/redemption/i);
  });

  it("validateCoupon returns the discount for a valid coupon", () => {
    const discount = validateCoupon({ ...baseCoupon }, 5_000);
    expect(discount).toBe(500);
  });
});
