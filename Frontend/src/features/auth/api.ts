import { apiClient } from "../../lib/api/client";
import type { AddressDto, AddressInput, AuthResponse, DemoRole, LoginInput, MfaVerifyInput, PublicUser, RegisterInput } from "./types";

export async function register(input: RegisterInput): Promise<AuthResponse> {
  return apiClient.post('/auth/register', input).then((res) => res.data);
}

/**
 * Sign in. An MFA-enabled account returns a challenge instead of a session;
 * the caller must then complete sign-in through verifyMfa. The response shape
 * is a flat record so the caller can branch on `mfaRequired`.
 */
export type LoginResult = {
  mfaRequired: boolean;
  user?: PublicUser;
  challengeToken?: string;
};

export async function login(input: LoginInput): Promise<LoginResult> {
  const data = await apiClient.post<LoginResult>('/auth/login', input).then((res) => res.data);
  return data;
}

/** Complete an MFA-challenged sign-in with a TOTP or recovery code. */
export async function verifyMfa(input: MfaVerifyInput): Promise<AuthResponse> {
  return apiClient.post('/auth/mfa/verify', input).then((res) => res.data);
}

/** Sign in to a pre-seeded demo account for the given role (no password). */
export async function demoLogin(role: DemoRole): Promise<AuthResponse> {
  return apiClient.post('/auth/demo', { role }).then((res) => res.data);
}

export async function refresh(): Promise<AuthResponse> {
  return apiClient.post('/auth/refresh').then((res) => res.data);
}

export async function logout(): Promise<void> {
  return apiClient.post('/auth/logout');
}

export async function getMe(): Promise<AuthResponse> {
  return apiClient.get('/auth/me').then((res) => res.data);
}

// MFA enrollment (for a signed-in user): begin, activate with a code, disable.
export async function setupMfa(): Promise<{ secret: string }> {
  return apiClient.post('/auth/mfa/setup').then((res) => res.data);
}

export async function enableMfa(code: string): Promise<{ recoveryCodes: string[] }> {
  return apiClient.post('/auth/mfa/enable', { code }).then((res) => res.data);
}

export async function disableMfa(password: string): Promise<{ mfaEnabled: boolean }> {
  return apiClient.post('/auth/mfa/disable', { password }).then((res) => res.data);
}

/** Update the signed-in user's first/last name. Email is not changeable. */
export async function updateProfile(input: { firstName?: string; lastName?: string }): Promise<AuthResponse> {
  return apiClient.patch('/account/profile', input).then((res) => res.data);
}

/** List the signed-in customer's saved shipping address (zero or one). */
export async function listAddresses(): Promise<{ items: AddressDto[] }> {
  return apiClient.get('/account/address').then((res) => res.data);
}

/** Create or replace the signed-in customer's shipping address. */
export async function upsertAddress(input: AddressInput): Promise<{ address: AddressDto }> {
  return apiClient.put('/account/address', input).then((res) => res.data);
}