import { ConflictError, NotFoundError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import type { CreateCouponInput, UpdateCouponInput } from "./schemas.js";

type Coupon = Awaited<ReturnType<typeof prisma.coupon.findFirstOrThrow>>;

/** Public shape: never leak internal ids beyond what staff needs. */
function toDto(coupon: Coupon) {
  return {
    id: coupon.id,
    code: coupon.code,
    percentOffBps: coupon.percentOffBps,
    amountOffCents: coupon.amountOffCents,
    minSubtotalCents: coupon.minSubtotalCents,
    maxRedemptions: coupon.maxRedemptions,
    timesRedeemed: coupon.timesRedeemed,
    expiresAt: coupon.expiresAt?.toISOString() ?? null,
    active: coupon.active,
    createdAt: coupon.createdAt.toISOString(),
    updatedAt: coupon.updatedAt.toISOString(),
  };
}

export type CouponDto = ReturnType<typeof toDto>;

export async function listCoupons(): Promise<CouponDto[]> {
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  return coupons.map(toDto);
}

export async function createCoupon(input: CreateCouponInput): Promise<CouponDto> {
  const code = input.code.toUpperCase();
  const existing = await prisma.coupon.findUnique({ where: { code } });
  if (existing) throw new ConflictError("A coupon with this code already exists");

  const coupon = await prisma.coupon.create({
    data: {
      code,
      percentOffBps: input.percentOffBps ?? null,
      amountOffCents: input.amountOffCents ?? null,
      minSubtotalCents: input.minSubtotalCents,
      maxRedemptions: input.maxRedemptions ?? null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      active: input.active,
    },
  });
  return toDto(coupon);
}

export async function updateCoupon(
  id: string,
  input: UpdateCouponInput,
): Promise<CouponDto> {
  const existing = await prisma.coupon.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Coupon not found");

  const coupon = await prisma.coupon.update({
    where: { id },
    data: {
      ...(input.active !== undefined ? { active: input.active } : {}),
      ...(input.minSubtotalCents !== undefined ? { minSubtotalCents: input.minSubtotalCents } : {}),
      ...(input.maxRedemptions !== undefined ? { maxRedemptions: input.maxRedemptions } : {}),
      ...(input.expiresAt !== undefined
        ? { expiresAt: input.expiresAt === null ? null : new Date(input.expiresAt) }
        : {}),
    },
  });
  return toDto(coupon);
}

export async function deleteCoupon(id: string): Promise<{ deleted: true }> {
  const existing = await prisma.coupon.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Coupon not found");
  await prisma.coupon.delete({ where: { id } });
  return { deleted: true };
}
