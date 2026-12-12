import { z } from "zod";

const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());

export const registerSchema = z.object({
  email,
  password: z.string().min(12).max(128),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
}).strict();

/**
 * Which sign-in page the credentials were submitted from. The backend rejects
 * a login whose account role does not match this portal and tells the client
 * which portal to use instead.
 */
export const loginSchema = z.object({
  email,
  password: z.string().min(1),
  portal: z.enum(["customer", "staff"]),
}).strict();

export const mfaVerifySchema = z.object({
  challengeToken: z.string().min(1).max(2048),
  code: z.string().trim().min(6).max(11),
  portal: z.enum(["customer", "staff"]),
}).strict();

export const mfaVerifyCodeSchema = z.object({
  code: z.string().trim().min(6).max(11),
}).strict();

export const mfaDisableSchema = z.object({
  password: z.string().min(1),
}).strict();

export const demoLoginSchema = z.object({
  role: z.enum(["CUSTOMER", "STAFF", "ADMIN", "SUPER_ADMIN"]),
}).strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;
export type DemoLoginInput = z.infer<typeof demoLoginSchema>;