import type { Role } from "@/features/auth/types";

export type { Role };

export type AdminUserDto = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  suspended: boolean;
  mfaEnabled: boolean;
  createdAt: string;
};

export type AdminUserPageDto = {
  items: AdminUserDto[];
  total: number;
  page: number;
  pageSize: number;
};

export type AuditEntryDto = {
  id: string;
  userId: string | null;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  ipAddress: string | null;
  createdAt: string;
};

export type AuditPageDto = {
  items: AuditEntryDto[];
  total: number;
  page: number;
  pageSize: number;
};
