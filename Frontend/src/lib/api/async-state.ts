import { createAsyncThunk } from "@reduxjs/toolkit";
import { normalizeApiError, type ApiProblem } from "./errors";

export type AsyncStatus = "idle" | "loading" | "succeeded" | "failed";

export type RequestState<T> = {
  data: T;
  status: AsyncStatus;
  error: ApiProblem | null;
  requestId: string | null;
};

export function requestState<T>(data: T): RequestState<T> {
  return { data, status: "idle", error: null, requestId: null };
}

export function beginRequest<T>(state: RequestState<T>, id: string): void {
  state.status = "loading";
  state.error = null;
  state.requestId = id;
}

export function finishRequest<T>(state: RequestState<T>, id: string, data: T): void {
  if (state.requestId !== id) return;
  state.data = data;
  state.status = "succeeded";
  state.requestId = null;
}

export function failRequest<T>(
  state: RequestState<T>,
  id: string,
  problem: ApiProblem | undefined,
  aborted: boolean,
): void {
  if (state.requestId !== id) return;
  state.status = aborted ? "idle" : "failed";
  state.error = aborted ? null : problem ?? normalizeApiError(undefined).toJSON();
  state.requestId = null;
}

export const createApiThunk = createAsyncThunk.withTypes<{ rejectValue: ApiProblem }>();

export function toApiProblem(error: unknown): ApiProblem {
  return normalizeApiError(error).toJSON();
}