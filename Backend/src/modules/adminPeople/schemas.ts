import { z } from "zod";

const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const nameField = z.string().trim().min(1).max(80);

export const inviteStaffSchema = z.object({
  email,
  firstName: nameField,
  lastName: nameField,
  // A temporary password the inviting admin shares out-of-band; the recipient
  // can change it once signed in. Kept simple (no email service in this build).
  password: z.string().min(12).max(128),
  role: z.enum(["STAFF", "ADMIN"]).default("STAFF"),
}).strict();

/**
 * Role assignment is Super-Admin-only (business rule 1). The role can be any of
 * the four tiers, but demoting the last Super Admin is blocked (rule 2).
 */
export const assignRoleSchema = z.object({
  role: z.enum(["CUSTOMER", "STAFF", "ADMIN", "SUPER_ADMIN"]),
}).strict();

export const updateCustomerSchema = z.object({
  firstName: nameField.optional(),
  lastName: nameField.optional(),
  suspended: z.boolean().optional(),
}).strict();

export const updateUserSchema = updateCustomerSchema;

export const customerQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  q: z.string().trim().max(120).optional(),
}).strict();

export const staffQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
}).strict();

export const auditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
  action: z.string().trim().max(120).optional(),
}).strict();

export const idParamsSchema = z.object({
  id: z.string().uuid(),
}).strict();

export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;
export type AssignRoleInput = z.infer<typeof assignRoleSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CustomerQuery = z.infer<typeof customerQuerySchema>;
export type StaffQuery = z.infer<typeof staffQuerySchema>;
export type AuditQuery = z.infer<typeof auditQuerySchema>;
