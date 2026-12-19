/** Ordered lowest -> highest tier; mirrors the backend Prisma `Role` enum. */
export const ROLE_TIERS = ["CUSTOMER", "STAFF", "ADMIN", "SUPER_ADMIN"] as const;

export type Role = (typeof ROLE_TIERS)[number];

/** True when the role is a back-office tier (STAFF and above). */
export function isBackOfficeRole(role: Role): boolean {
  return role === "STAFF" || role === "ADMIN" || role === "SUPER_ADMIN";
}

/** Which sign-in page credentials are submitted from. */
export type LoginPortal = "customer" | "staff";

export type PublicUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  mfaEnabled: boolean;
};

export type LoginInput = {
  email: string;
  password: string;
  portal: LoginPortal;
};

/** Role to assume for a one-click demo sign-in. */
export type DemoRole = "CUSTOMER" | "STAFF" | "ADMIN" | "SUPER_ADMIN";

export type RegisterInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

export type AuthResponse = { user: PublicUser };

/** Saved customer shipping address, as returned by the account API. */
export type AddressDto = {
  id: string;
  fullName: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string | null;
};

/** Body to create or replace the customer's shipping address. */
export type AddressInput = {
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone?: string;
};

/** Response from a login that requires an MFA challenge to be satisfied. */
export type MfaChallengeResponse = { mfaRequired: true; challengeToken: string };

/** Body to complete an MFA-challenged sign-in. */
export type MfaVerifyInput = {
  challengeToken: string;
  code: string;
  portal: LoginPortal;
};