import {
  fixtureCheckLogin,
  fixtureEndSession,
  fixtureRegister,
  fixtureRequireUser,
  fixtureStartSession,
} from "../../lib/fixtures/auth";
import { fixtureMergeGuestCart } from "../../lib/fixtures/cart";
import { fixtureDelay } from "../../lib/fixtures/runtime";
import type { AuthResponse, LoginInput, RegisterInput } from "./types";

export async function register(input: RegisterInput): Promise<AuthResponse> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(320);
  return { user: fixtureRegister(input) };
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(320);
  const user = fixtureCheckLogin(input);
  if (user.role === "CUSTOMER") fixtureMergeGuestCart(user.id);
  fixtureStartSession(user);
  return { user };
}

export async function refresh(): Promise<AuthResponse> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay();
  return { user: fixtureRequireUser() };
}

export async function logout(): Promise<void> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay();
  fixtureEndSession();
}

export async function getMe(): Promise<AuthResponse> {
  // INTEGRATION POINT: replace body with apiClient call
  await fixtureDelay(220);
  return { user: fixtureRequireUser() };
}