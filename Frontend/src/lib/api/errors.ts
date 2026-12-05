import { isAxiosError } from "axios";

export type FieldError = {
  field: string;
  message: string;
};

export type ApiProblem = {
  status: number;
  title: string;
  detail: string;
  fieldErrors: FieldError[];
};

export class ApiError extends Error implements ApiProblem {
  readonly status: number;
  readonly title: string;
  readonly detail: string;
  readonly fieldErrors: FieldError[];

  constructor(problem: ApiProblem) {
    super(problem.detail);
    this.name = "ApiError";
    this.status = problem.status;
    this.title = problem.title;
    this.detail = problem.detail;
    this.fieldErrors = problem.fieldErrors;
  }

  toJSON(): ApiProblem {
    return {
      status: this.status,
      title: this.title,
      detail: this.detail,
      fieldErrors: this.fieldErrors,
    };
  }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function nonblank(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function parseFieldErrors(value: unknown): FieldError[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    const item = asRecord(entry);
    const field = nonblank(item?.field);
    const message = nonblank(item?.message);
    return field && message ? [{ field, message }] : [];
  });
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (isAxiosError<unknown>(error)) {
    if (!error.response) {
      const cancelled = error.code === "ERR_CANCELED";
      const timedOut = error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";
      return new ApiError({
        status: 0,
        title: cancelled ? "Request cancelled" : timedOut ? "Request timed out" : "Connection error",
        detail: cancelled
          ? "The request was cancelled."
          : timedOut
            ? "yourMate did not respond in time. Try again."
            : "Could not reach yourMate. Check your connection and try again.",
        fieldErrors: [],
      });
    }

    const { status, data, statusText } = error.response;
    const problem = asRecord(data);
    return new ApiError({
      status,
      title: nonblank(problem?.title) ?? nonblank(statusText) ?? "Request failed",
      detail: nonblank(problem?.detail) ?? "yourMate could not complete the request.",
      fieldErrors: parseFieldErrors(problem?.invalid_params),
    });
  }

  return new ApiError({
    status: 0,
    title: "Unexpected error",
    detail: "Something went wrong. Try again.",
    fieldErrors: [],
  });
}