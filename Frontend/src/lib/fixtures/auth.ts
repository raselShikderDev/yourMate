import { z } from "zod";
import type { LoginInput, PublicUser, RegisterInput } from "../../features/auth/types";
import { fixtureError, fixtureId } from "./runtime";

const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const loginSchema = z.object({ email, password: z.string().min(1) }).strict();
const registerSchema = z.object({
  email,
  password: z.string().min(12).max(128),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
}).strict();

export const demoCustomer: Readonly<PublicUser> = Object.freeze({
  id: fixtureId(1, 1),
  email: "maya.chen@example.com",
  firstName: "Maya",
  lastName: "Chen",
  role: "CUSTOMER",
});

export const demoStaff: Readonly<PublicUser> = Object.freeze({
  id: fixtureId(1, 2),
  email: "jordan.reed@example.com",
  firstName: "Jordan",
  lastName: "Reed",
  role: "STAFF",
});

// Only public profiles are retained. No passwords or session tokens are stored.
const users = new Map<string, Readonly<PublicUser>>([
  [demoCustomer.email, demoCustomer],
  [demoStaff.email, demoStaff],
]);
let currentUser: Readonly<PublicUser> | null = null;

function parse<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw fixtureError(422, "One or more request parameters failed validation", result.error.issues.map((issue) => ({
      field: ["body", ...issue.path].join("."),
      message: issue.message,
    })));
  }
  return result.data;
}

export function fixtureCurrentUser(): PublicUser | null {
  return currentUser ? { ...currentUser } : null;
}

export function fixtureRequireUser(role?: PublicUser["role"]): PublicUser {
  const user = fixtureCurrentUser();
  if (!user) throw fixtureError(401, "Authentication required");
  if (role && user.role !== role) {
    throw fixtureError(403, role === "STAFF" ? "Staff access is required" : "Customer access is required");
  }
  return user;
}

// Fixture auth is a simulation, not a credential check. Any 12–128 character
// password works for a recognized demo or newly registered demo email.
export function fixtureCheckLogin(input: LoginInput): PublicUser {
  const { email: normalizedEmail, password } = parse(loginSchema, input);
  const user = users.get(normalizedEmail);
  if (!user || password.length < 12 || password.length > 128) {
    throw fixtureError(401, "Invalid email or password");
  }
  return { ...user };
}

export function fixtureRegister(input: RegisterInput): PublicUser {
  const { email: normalizedEmail, firstName, lastName } = parse(registerSchema, input);
  if (users.has(normalizedEmail)) throw fixtureError(409, "An account with this email already exists");

  const user: PublicUser = {
    id: fixtureId(1, users.size + 1),
    email: normalizedEmail,
    firstName,
    lastName,
    role: "CUSTOMER",
  };
  users.set(user.email, user);
  fixtureStartSession(user);
  return { ...user };
}

export function fixtureStartSession(user: PublicUser): void {
  currentUser = { ...user };
}

export function fixtureEndSession(): void {
  currentUser = null;
}