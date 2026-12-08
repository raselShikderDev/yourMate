import { z } from "zod";

const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());

export const registerSchema = z.object({
  email,
  password: z.string().min(12).max(128),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
}).strict();

export const loginSchema = z.object({
  email,
  password: z.string().min(1),
}).strict();

export const mfaVerifySchema = z.object({
  challengeToken: z.string().min(1).max(2048),
  code: z.string().trim().min(6).max(11),
}).strict();

export const mfaVerifyCodeSchema = z.object({
  code: z.string().trim().min(6).max(11),
}).strict();

export const mfaDisableSchema = z.object({
  password: z.string().min(1),
}).strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type MfaVerifyInput = z.infer<typeof mfaVerifySchema>;