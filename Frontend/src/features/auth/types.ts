export type Role = "CUSTOMER" | "STAFF";

/** Which sign-in page credentials are submitted from. */
export type LoginPortal = "customer" | "staff";

export type PublicUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
};

export type LoginInput = {
  email: string;
  password: string;
  portal: LoginPortal;
};

export type RegisterInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

export type AuthResponse = { user: PublicUser };