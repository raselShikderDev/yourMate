import { ApiError, type FieldError } from "../api/errors";

export function fixtureDelay(ms = 280): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function fixtureId(namespace: number, index: number): string {
  return `10000000-0000-4000-8000-${String(namespace).padStart(2, "0")}${String(index).padStart(10, "0")}`;
}

const titles: Record<number, string> = {
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  422: "Unprocessable Content",
};

export function fixtureError(status: number, detail: string, fieldErrors: FieldError[] = []): ApiError {
  return new ApiError({
    status,
    title: titles[status] ?? "Request failed",
    detail,
    fieldErrors,
  });
}

export function invalidField(field: string, message: string): never {
  throw fixtureError(422, "One or more request parameters failed validation", [{ field, message }]);
}