export interface FieldError {
  field: string;
  message: string;
}

/**
 * Base RFC 9457 Problem Details error class.
 */
export class ProblemError extends Error {
  public readonly status: number;
  public readonly title: string;
  public readonly detail: string;
  public readonly type: string;
  public readonly invalidParams?: FieldError[];
  public readonly extensions?: Record<string, unknown>;

  constructor(params: {
    status: number;
    title: string;
    detail: string;
    type?: string;
    invalidParams?: FieldError[];
    extensions?: Record<string, unknown>;
  }) {
    super(params.detail);
    this.name = "ProblemError";
    this.status = params.status;
    this.title = params.title;
    this.detail = params.detail;
    this.type = params.type ?? "about:blank";
    this.invalidParams = params.invalidParams;
    this.extensions = params.extensions;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  public toJSON(instanceUri?: string) {
    return {
      type: this.type,
      title: this.title,
      status: this.status,
      detail: this.detail,
      ...(instanceUri ? { instance: instanceUri } : {}),
      ...(this.invalidParams ? { invalid_params: this.invalidParams } : {}),
      ...(this.extensions ? this.extensions : {}),
    };
  }
}

export class ValidationError extends ProblemError {
  constructor(invalidParams: FieldError[], detail = "One or more request parameters failed validation") {
    super({
      status: 422,
      title: "Unprocessable Content",
      detail,
      type: "https://yourMate.dev/errors/validation-failed",
      invalidParams,
    });
    this.name = "ValidationError";
  }
}

export class UnauthorizedError extends ProblemError {
  constructor(detail = "Authentication required or credentials invalid") {
    super({
      status: 401,
      title: "Unauthorized",
      detail,
      type: "https://yourMate.dev/errors/unauthorized",
    });
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends ProblemError {
  constructor(detail = "You do not have permission to access this resource") {
    super({
      status: 403,
      title: "Forbidden",
      detail,
      type: "https://yourMate.dev/errors/forbidden",
    });
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends ProblemError {
  constructor(detail = "The requested resource was not found") {
    super({
      status: 404,
      title: "Not Found",
      detail,
      type: "https://yourMate.dev/errors/not-found",
    });
    this.name = "NotFoundError";
  }
}

export class ConflictError extends ProblemError {
  constructor(detail: string, extensions?: Record<string, unknown>) {
    super({
      status: 409,
      title: "Conflict",
      detail,
      type: "https://yourMate.dev/errors/conflict",
      extensions,
    });
    this.name = "ConflictError";
  }
}

export class InternalServerError extends ProblemError {
  constructor(detail = "An unexpected error occurred while processing the request") {
    super({
      status: 500,
      title: "Internal Server Error",
      detail,
      type: "https://yourMate.dev/errors/internal-server-error",
    });
    this.name = "InternalServerError";
  }
}