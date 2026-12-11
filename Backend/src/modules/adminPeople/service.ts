import { Prisma, Role } from "@prisma/client";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../lib/errors.js";
import { hashPassword } from "../../lib/password.js";
import { prisma } from "../../lib/prisma.js";
import type {
  AssignRoleInput,
  AuditQuery,
  CustomerQuery,
  InviteStaffInput,
  StaffQuery,
  UpdateCustomerInput,
} from "./schemas.js";

function publicUser(user: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  suspended: boolean;
  mfaEnabled: boolean;
  createdAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    suspended: user.suspended,
    mfaEnabled: user.mfaEnabled,
    createdAt: user.createdAt.toISOString(),
  };
}

export type AdminUserDto = ReturnType<typeof publicUser>;

/** Every active Super Admin. Used to protect the last one from lockout. */
/**
 * Count active Super Admins other than the given user. Used to decide whether
 * demoting `excludeId` would remove the last one: the target must be excluded
 * from its own count, or self-demotion of a lone Super Admin would still see a
 * count of one and slip through.
 */
async function countOtherActiveSuperAdmins(
  tx: Prisma.TransactionClient,
  excludeId: string,
): Promise<number> {
  return tx.user.count({
    where: { role: Role.SUPER_ADMIN, suspended: false, id: { not: excludeId } },
  });
}

// ---- Customers (read + edit + suspend) ----
export async function listCustomers(query: CustomerQuery): Promise<{
  items: AdminUserDto[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const where: Prisma.UserWhereInput = {
    role: Role.CUSTOMER,
    ...(query.q
      ? {
          OR: [
            { email: { contains: query.q, mode: "insensitive" } },
            { firstName: { contains: query.q, mode: "insensitive" } },
            { lastName: { contains: query.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return { items: rows.map(publicUser), total, page: query.page, pageSize: query.pageSize };
}

export async function getCustomer(id: string): Promise<AdminUserDto> {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || user.role !== Role.CUSTOMER) throw new NotFoundError("Customer not found");
  return publicUser(user);
}

export async function updateCustomer(
  actor: { userId: string; ip: string | null },
  id: string,
  input: UpdateCustomerInput,
): Promise<AdminUserDto> {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Customer not found");
  if (existing.role !== Role.CUSTOMER) {
    throw new ValidationError([
      { field: "id", message: "This account is not a customer" },
    ]);
  }

  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: {
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(input.suspended !== undefined ? { suspended: input.suspended } : {}),
      },
    });

    // Suspending revokes every refresh session so an active session cannot persist.
    if (input.suspended === true) {
      await tx.refreshSession.updateMany({
        where: { userId: id, isRevoked: false },
        data: { isRevoked: true },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: actor.userId,
        action: input.suspended === true ? "people.customer.suspend" : input.suspended === false ? "people.customer.reinstate" : "people.customer.update",
        entityType: "user",
        entityId: id,
        ipAddress: actor.ip,
        metadata: { email: existing.email, changes: input },
      },
    });

    return updated;
  });

  return publicUser(user);
}

// ---- Staff & admin management (Super-Admin gated) ----
export async function listStaff(query: StaffQuery): Promise<{
  items: AdminUserDto[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const where: Prisma.UserWhereInput = {
    role: { in: [Role.STAFF, Role.ADMIN, Role.SUPER_ADMIN] },
  };

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return { items: rows.map(publicUser), total, page: query.page, pageSize: query.pageSize };
}

/**
 * Invite a back-office user (STAFF or ADMIN). ADMIN can be granted here but
 * only a Super Admin can reach this endpoint (rule 1), so no ADMIN can mint
 * another ADMIN.
 */
export async function inviteStaff(
  actor: { userId: string; ip: string | null },
  input: InviteStaffInput,
): Promise<AdminUserDto> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new ConflictError("An account with this email already exists");

  const passwordHash = await hashPassword(input.password, { algorithm: "argon2id" });

  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      role: input.role,
      firstName: input.firstName,
      lastName: input.lastName,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: actor.userId,
      action: "people.staff.invite",
      entityType: "user",
      entityId: user.id,
      ipAddress: actor.ip,
      metadata: { email: user.email, role: user.role },
    },
  });

  return publicUser(user);
}

/**
 * Assign any role. Super-Admin-only (rule 1). Demoting or deactivating the
 * last active Super Admin is blocked (rule 2) so a break-glass account always
 * remains.
 */
export async function assignRole(
  actor: { userId: string; ip: string | null },
  targetId: string,
  input: AssignRoleInput,
): Promise<AdminUserDto> {
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw new NotFoundError("User not found");

  if (target.role === input.role) {
    throw new ValidationError([
      { field: "role", message: `User already has the ${input.role} role` },
    ]);
  }

  const demotingSuperAdmin =
    target.role === Role.SUPER_ADMIN && input.role !== Role.SUPER_ADMIN;

  const user = await prisma.$transaction(async (tx) => {
    if (demotingSuperAdmin) {
      // Exclude the target: demoting it is safe only if another active Super
      // Admin would remain afterwards.
      const others = await countOtherActiveSuperAdmins(tx, targetId);
      if (others < 1) {
        throw new ForbiddenError("Cannot demote the last active Super Admin");
      }
    }

    const updated = await tx.user.update({
      where: { id: targetId },
      data: { role: input.role },
    });

    await tx.auditLog.create({
      data: {
        userId: actor.userId,
        action: "people.role.assign",
        entityType: "user",
        entityId: targetId,
        ipAddress: actor.ip,
        metadata: { email: target.email, from: target.role, to: input.role },
      },
    });

    return updated;
  });

  return publicUser(user);
}

// ---- Audit log viewer ----
export async function listAuditLog(query: AuditQuery): Promise<{
  items: {
    id: string;
    userId: string | null;
    userEmail: string | null;
    action: string;
    entityType: string;
    entityId: string | null;
    metadata: Prisma.JsonValue | null;
    ipAddress: string | null;
    createdAt: string;
  }[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const where: Prisma.AuditLogWhereInput = {
    ...(query.action ? { action: { contains: query.action, mode: "insensitive" } } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { email: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      userEmail: row.user?.email ?? null,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      metadata: row.metadata,
      ipAddress: row.ipAddress,
      createdAt: row.createdAt.toISOString(),
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
  };
}
