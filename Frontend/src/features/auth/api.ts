import { apiClient } from "../../lib/api/client";
import type { AuthResponse, LoginInput, RegisterInput } from "./types";

export async function register(input: RegisterInput): Promise<AuthResponse> {
  return apiClient.post('/auth/register', input).then((res) => res.data);
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  return apiClient.post('/auth/login', input).then((res) => res.data);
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