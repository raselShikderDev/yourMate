import { apiClient } from "../../lib/api/client";
import type { AdminUserDto, AdminUserPageDto, AuditPageDto, Role } from "./types";

const base = "/admin";
const team = "/admin/team/users";

// ---- Customers (ADMIN gated) ----
export async function listCustomers(query: { page?: number; pageSize?: number; q?: string } = {}): Promise<AdminUserPageDto> {
  return apiClient.get(`${base}/customers`, { params: query }).then((res) => res.data);
}

export type UpdateCustomerInput = Partial<{ firstName: string; lastName: string; suspended: boolean }>;

export async function updateCustomer(id: string, input: UpdateCustomerInput): Promise<AdminUserDto> {
  return apiClient.patch(`${base}/customers/${id}`, input).then((res) => res.data);
}

// ---- Team / staff management (SUPER_ADMIN gated) ----
export async function listTeam(query: { page?: number; pageSize?: number } = {}): Promise<AdminUserPageDto> {
  return apiClient.get(team, { params: query }).then((res) => res.data);
}

export type InviteStaffInput = {
  email: string;
  firstName: string;
  lastName: string;
  password: string;
  role: "STAFF" | "ADMIN";
};

export async function inviteStaff(input: InviteStaffInput): Promise<AdminUserDto> {
  return apiClient.post(`${team}/invite`, input).then((res) => res.data);
}

export async function assignRole(id: string, role: Role): Promise<AdminUserDto> {
  return apiClient.post(`${team}/${id}/role`, { role }).then((res) => res.data);
}

export async function updateUserStatus(id: string, input: { suspended: boolean }): Promise<AdminUserDto> {
  return apiClient.patch(`/admin/team/users/${id}/status`, input).then((res) => res.data);
}

// ---- Audit log (ADMIN gated) ----
export async function listAuditLog(query: { page?: number; pageSize?: number; action?: string } = {}): Promise<AuditPageDto> {
  return apiClient.get(`${base}/audit-log`, { params: query }).then((res) => res.data);
}
