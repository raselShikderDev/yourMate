import type { RequestHandler } from "express";
import type { ZodTypeAny } from "zod";
import { ValidationError } from "../lib/errors.js";

type Source = "body" | "query" | "params";

/**
 * Validated values live in res.locals.validated[source]. In Express 5,
 * req.query is a getter; do not assign parsed query values back to it.
 */
export function validate(schema: ZodTypeAny, source: Source = "body"): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      next(
        new ValidationError(
          result.error.issues.map((issue) => ({
            field: [source, ...issue.path.map(String)].join("."),
            message: issue.message,
          })),
        ),
      );
      return;
    }

    const validated = (res.locals.validated ?? {}) as Partial<Record<Source, unknown>>;
    validated[source] = result.data;
    res.locals.validated = validated;
    next();
  };
}