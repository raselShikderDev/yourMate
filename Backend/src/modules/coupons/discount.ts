/**
 * Coupon discount calculation.
 *
 * Discounts are computed on the merchandise subtotal (excluding shipping and
 * tax). Percent-off coupons use basis points (e.g. 1_000 bps = 10%); flat
 * amount coupons subtract a fixed cent value. The discount never exceeds the
 * subtotal, and a coupon is only valid when active, unexpired, below its
 * redemption cap, and above its minimum-subtotal threshold.
 */

export type CouponShape = {
  code: string;
  percentOffBps: number | null;
  amountOffCents: number | null;
  minSubtotalCents: number;
  maxRedemptions: number | null;
  timesRedeemed: number;
  expiresAt: Date | null;
  active: boolean;
};

/** Compute the discount owed for a coupon against a given subtotal. */
export function computeDiscountCents(coupon: CouponShape, subtotalCents: number): number {
  if (subtotalCents < coupon.minSubtotalCents) return 0;

  let discount: number;
  if (coupon.percentOffBps !== null) {
    discount = Math.round((subtotalCents * coupon.percentOffBps) / 10_000);
  } else if (coupon.amountOffCents !== null) {
    discount = coupon.amountOffCents;
  } else {
    discount = 0;
  }

  // Never discount past the subtotal.
  return Math.min(discount, subtotalCents);
}

/**
 * Validate a coupon and return the discount it provides for the given
 * subtotal. Throws if the coupon is invalid, inactive, expired, exhausted,
 * or the subtotal is below the minimum.
 */
export function validateCoupon(
  coupon: CouponShape | null,
  subtotalCents: number,
): number {
  if (!coupon) {
    throw new CouponError("This coupon code is not valid");
  }
  if (!coupon.active) {
    throw new CouponError("This coupon is no longer valid");
  }
  if (coupon.expiresAt && coupon.expiresAt <= new Date()) {
    throw new CouponError("This coupon has expired");
  }
  if (coupon.maxRedemptions !== null && coupon.timesRedeemed >= coupon.maxRedemptions) {
    throw new CouponError("This coupon has reached its redemption limit");
  }
  if (subtotalCents < coupon.minSubtotalCents) {
    throw new CouponError(
      `This coupon requires a minimum subtotal of ${coupon.minSubtotalCents} cents`,
    );
  }

  return computeDiscountCents(coupon, subtotalCents);
}

export class CouponError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CouponError";
  }
}
