import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import {
  InternalServerError,
  NotFoundError,
  ProblemError,
  ValidationError,
} from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export const notFound: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`No route matches ${req.method} ${req.path}`));
};

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  if (res.headersSent) {
    logger.error({ err: error, requestId: res.locals.requestId }, "Error after headers were sent");
    res.end();
    return;
  }

  let problem: ProblemError;

  if (error instanceof ProblemError) {
    problem = error;
  } else if (error instanceof ZodError) {
    problem = new ValidationError(
      error.issues.map((issue) => ({
        field: issue.path.map(String).join("."),
        message: issue.message,
      })),
    );
  } else if (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === 400
  ) {
    problem = new ProblemError({
      status: 400,
      title: "Bad Request",
      detail: "The request body contains invalid JSON",
    });
  } else {
    logger.error(
      { err: error, requestId: res.locals.requestId, method: req.method, path: req.path },
      "Unhandled request error",
    );
    problem = new InternalServerError();
  }

  res
    .status(problem.status)
    .type("application/problem+json")
    .json(problem.toJSON(req.originalUrl));
};