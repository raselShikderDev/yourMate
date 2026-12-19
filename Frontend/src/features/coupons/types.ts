export type CouponScope = "available" | "deleted";

export type CouponCreatorDto = {
  name: string;
  email: string;
};

export type CouponDto = {
  id: string;
  code: string;
  percentOffBps: number | null;
  amountOffCents: number | null;
  minSubtotalCents: number;
  maxRedemptions: number | null;
  timesRedeemed: number;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  createdBy: CouponCreatorDto | null;
};

export type CouponActivityDto = {
  id: string;
  action: string;
  userEmail: string | null;
  userName: string | null;
  metadata: unknown;
  createdAt: string;
};

/** Payload to create a coupon. Exactly one of percentOffBps / amountOffCents. */
export type CreateCouponInput = {
  code: string;
  percentOffBps?: number;
  amountOffCents?: number;
  minSubtotalCents: number;
  maxRedemptions?: number;
  expiresAt?: string;
  active: boolean;
};

/** Payload to edit the mutable fields of an existing coupon. */
export type UpdateCouponInput = {
  active?: boolean;
  minSubtotalCents?: number;
  maxRedemptions?: number | null;
  expiresAt?: string | null;
};
