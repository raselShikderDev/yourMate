import { ConflictError, NotFoundError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import type { CreateCouponInput, UpdateCouponInput } from "./schemas.js";

type Coupon = Awaited<ReturnType<typeof prisma.coupon.findFirstOrThrow>>;

/** How long a soft-deleted coupon is retained before it is hard-purged. */
const PURGE_AFTER_MS = 6 * 30 * 24 * 60 * 60 * 1000;

type Actor = { userId: string; ip: string | null };

export type CouponScope = "available" | "deleted";

/**
 * A coupon is soft-deleted by setting `deletedAt`. Because the build has no
 * scheduler, expired soft-deletes are hard-removed opportunistically on each
 * list request.
 */
async function purgeExpiredDeletes(): Promise<void> {
  const cutoff = new Date(Date.now() - PURGE_AFTER_MS);
  await prisma.coupon.deleteMany({
    where: { deletedAt: { not: null, lt: cutoff } },
  });
}

type CreatorShape = { firstName: string; lastName: string; email: string } | null;

/** Public shape: never leak internal ids beyond what staff needs. */
function toDto(coupon: Coupon & { createdBy?: CreatorShape }) {
  const creator = coupon.createdBy ?? null;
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
    deletedAt: coupon.deletedAt?.toISOString() ?? null,
    createdBy: creator
      ? {
          name: `${creator.firstName} ${creator.lastName}`.trim() || creator.email,
          email: creator.email,
        }
      : null,
  };
}

export type CouponDto = ReturnType<typeof toDto>;

export async function listCoupons(scope: CouponScope = "available"): Promise<CouponDto[]> {
  await purgeExpiredDeletes();
  const coupons = await prisma.coupon.findMany({
    where: scope === "deleted" ? { deletedAt: { not: null } } : { deletedAt: null },
    include: { createdBy: { select: { firstName: true, lastName: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });
  return coupons.map(toDto);
}

export type CouponActivityDto = {
  id: string;
  action: string;
  userEmail: string | null;
  userName: string | null;
  metadata: unknown;
  createdAt: string;
};

/** The audit trail for one coupon: who created it, what changed, when. */
export async function listCouponActivity(id: string): Promise<CouponActivityDto[]> {
  const existing = await prisma.coupon.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new NotFoundError("Coupon not found");

  const rows = await prisma.auditLog.findMany({
    where: { entityType: "coupon", entityId: id },
    include: { user: { select: { firstName: true, lastName: true, email: true } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    userEmail: row.user?.email ?? null,
    userName: row.user
      ? `${row.user.firstName} ${row.user.lastName}`.trim() || row.user.email
      : null,
    metadata: row.metadata,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createCoupon(
  input: CreateCouponInput,
  actor: Actor,
): Promise<CouponDto> {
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
      createdById: actor.userId,
    },
    include: { createdBy: { select: { firstName: true, lastName: true, email: true } } },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "coupon.create",
      entityType: "coupon",
      entityId: coupon.id,
      ipAddress: actor.ip,
      metadata: {
        code: coupon.code,
        percentOffBps: coupon.percentOffBps,
        amountOffCents: coupon.amountOffCents,
        minSubtotalCents: coupon.minSubtotalCents,
        maxRedemptions: coupon.maxRedemptions,
        expiresAt: coupon.expiresAt?.toISOString() ?? null,
        active: coupon.active,
      },
    },
  });

  return toDto(coupon);
}

/** Build a `{ before, after }` metadata with only the fields that changed. */
function changedFields(existing: Coupon, input: UpdateCouponInput) {
  const before: Record<string, unknown> = {};
  const after: Record<string, unknown> = {};

  if (input.active !== undefined && input.active !== existing.active) {
    before.active = existing.active;
    after.active = input.active;
  }
  if (input.minSubtotalCents !== undefined && input.minSubtotalCents !== existing.minSubtotalCents) {
    before.minSubtotalCents = existing.minSubtotalCents;
    after.minSubtotalCents = input.minSubtotalCents;
  }
  if (input.maxRedemptions !== undefined && input.maxRedemptions !== existing.maxRedemptions) {
    before.maxRedemptions = existing.maxRedemptions;
    after.maxRedemptions = input.maxRedemptions;
  }
  if (input.expiresAt !== undefined) {
    const next = input.expiresAt === null ? null : new Date(input.expiresAt);
    const current = existing.expiresAt;
    if ((next?.getTime() ?? null) !== (current?.getTime() ?? null)) {
      before.expiresAt = current?.toISOString() ?? null;
      after.expiresAt = next?.toISOString() ?? null;
    }
  }

  return { before, after };
}

function rejectIfDeleted(coupon: Coupon) {
  if (coupon.deletedAt) {
    throw new ConflictError("This coupon was deleted and is read-only");
  }
}

export async function updateCoupon(
  id: string,
  input: UpdateCouponInput,
  actor: Actor,
): Promise<CouponDto> {
  const existing = await prisma.coupon.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Coupon not found");
  rejectIfDeleted(existing);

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
    include: { createdBy: { select: { firstName: true, lastName: true, email: true } } },
  });

  const { before, after } = changedFields(existing, input);
  if (Object.keys(after).length > 0) {
    await prisma.auditLog.create({
      data: {
        userId: actor.userId,
        action: after.active === false ? "coupon.deactivate" : "coupon.update",
        entityType: "coupon",
        entityId: coupon.id,
        ipAddress: actor.ip,
        metadata: { before, after },
      },
    });
  }

  return toDto(coupon);
}

export async function deleteCoupon(
  id: string,
  actor: Actor,
): Promise<{ deleted: true }> {
  const existing = await prisma.coupon.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Coupon not found");
  rejectIfDeleted(existing);

  await prisma.coupon.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "coupon.delete",
      entityType: "coupon",
      entityId: id,
      ipAddress: actor.ip,
      metadata: { code: existing.code, deletedAt: new Date().toISOString() },
    },
  });

  return { deleted: true };
}
