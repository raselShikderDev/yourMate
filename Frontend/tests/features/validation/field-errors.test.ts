import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { checkoutAddressSchema, checkoutSchema } from "@/features/checkout/schemas";
import {
  apiFieldErrors,
  fieldLabel,
  groupFieldErrors,
  zodIssuesToFieldErrors,
} from "@/lib/validation/field-errors";

type ParseResult = z.SafeParseReturnType<unknown, unknown>;

function issuesOf(result: ParseResult): z.ZodIssue[] {
  if (result.success) throw new Error("expected validation to fail");
  return result.error.issues;
}

function firstFieldError(result: ParseResult) {
  if (result.success) throw new Error("expected validation to fail");
  const [error] = zodIssuesToFieldErrors(result.error);
  if (!error) throw new Error("expected at least one field error");
  return error;
}

describe("zodIssuesToFieldErrors", () => {
  it("rewrites the reported over-length state message with the field name", () => {
    const result = checkoutAddressSchema.safeParse({
      fullName: "Casey Morgan",
      line1: "8 Oak Avenue",
      city: "Austin",
      state: "x".repeat(120),
      postalCode: "78701",
      country: "US",
    });
    const error = firstFieldError(result);
    expect(error.field).toBe("state");
    expect(error.message).toBe("State must be 100 characters or fewer.");
  });

  it("does not emit the bare Zod default message", () => {
    const result = checkoutAddressSchema.safeParse({
      fullName: "Casey Morgan",
      line1: "8 Oak Avenue",
      city: "Austin",
      state: "x".repeat(120),
      postalCode: "78701",
      country: "US",
    });
    const [issue] = issuesOf(result);
    expect(issue?.message).toBe("String must contain at most 100 character(s)");
    const { message } = firstFieldError(result);
    expect(message).not.toContain("String must contain at most 100 character(s)");
    expect(message.startsWith("State")).toBe(true);
  });

  it("names the field for a blank required value (refine custom message)", () => {
    const result = checkoutAddressSchema.safeParse({
      fullName: "   ",
      line1: "8 Oak Avenue",
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "US",
    });
    const error = firstFieldError(result);
    expect(error.field).toBe("fullName");
    expect(error.message).toBe("Full name is required.");
  });

  it("names the field for an empty required string (too_small)", () => {
    const result = checkoutAddressSchema.safeParse({
      fullName: "Casey Morgan",
      line1: "",
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "US",
    });
    const error = firstFieldError(result);
    expect(error.field).toBe("line1");
    expect(error.message).toBe("Address is required.");
  });

  it("names the field for an invalid email", () => {
    const result = checkoutSchema.safeParse({
      address: {
        fullName: "Casey Morgan",
        line1: "8 Oak Avenue",
        city: "Austin",
        state: "TX",
        postalCode: "78701",
        country: "US",
      },
      shippingMethod: "standard",
      email: "not-an-email",
    });
    const error = firstFieldError(result);
    expect(error.field).toBe("email");
    expect(error.message).toBe("Email must be a valid email address.");
  });

  it("names the field for an invalid country regex", () => {
    const result = checkoutAddressSchema.safeParse({
      fullName: "Casey Morgan",
      line1: "8 Oak Avenue",
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "usa",
    });
    const error = firstFieldError(result);
    expect(error.field).toBe("country");
    expect(error.message).toBe("Country code: use a two-letter uppercase country code.");
  });

  it("names the field for a missing required field (invalid_type)", () => {
    const result = checkoutAddressSchema.safeParse({
      fullName: "Casey Morgan",
      line1: "8 Oak Avenue",
      city: "Austin",
      state: "TX",
      country: "US",
    });
    const error = firstFieldError(result);
    expect(error.field).toBe("postalCode");
    expect(error.message).toBe("Postal code is required.");
  });

  it("joins nested paths with dots and labels with the last segment", () => {
    const result = checkoutSchema.safeParse({
      address: {
        fullName: "Casey Morgan",
        line1: "8 Oak Avenue",
        city: "Austin",
        state: "x".repeat(120),
        postalCode: "78701",
        country: "US",
      },
      shippingMethod: "standard",
    });
    const error = firstFieldError(result);
    expect(error.field).toBe("address.state");
    expect(error.message).toBe("State must be 100 characters or fewer.");
  });
});

describe("apiFieldErrors", () => {
  it("normalizes a raw invalid_params problem body", () => {
    const errors = apiFieldErrors({
      title: "Invalid request",
      detail: "Validation failed",
      invalid_params: [
        { field: "coupon.percentOff", message: "Must be between 1 and 100" },
        { field: "coupon.expiresAt", message: "Must be a future date" },
      ],
    });
    expect(errors).toEqual([
      { field: "coupon.percentOff", message: "Must be between 1 and 100." },
      { field: "coupon.expiresAt", message: "Must be a future date." },
    ]);
  });

  it("reads fieldErrors directly off an ApiError-shaped object", () => {
    const errors = apiFieldErrors({
      status: 422,
      title: "Invalid",
      detail: "bad",
      fieldErrors: [{ field: "state", message: "State is not serviceable" }],
    });
    expect(errors).toEqual([{ field: "state", message: "State is not serviceable." }]);
  });

  it("drops entries missing a field or message and returns [] for junk", () => {
    expect(
      apiFieldErrors({ invalid_params: [{ field: "x" }, { message: "y" }, "nope", { field: "ok", message: "fine" }] }),
    ).toEqual([{ field: "ok", message: "fine." }]);
    expect(apiFieldErrors(undefined)).toEqual([]);
    expect(apiFieldErrors("nope")).toEqual([]);
  });
});

describe("groupFieldErrors", () => {
  it("groups by field and builds a deduped summary", () => {
    const grouped = groupFieldErrors([
      { field: "state", message: "State must be 100 characters or fewer." },
      { field: "country", message: "Country code is required." },
      { field: "state", message: "State must be 100 characters or fewer." },
    ]);
    expect(grouped.byField).toEqual({
      state: "State must be 100 characters or fewer.",
      country: "Country code is required.",
    });
    expect(grouped.summary).toEqual([
      "State must be 100 characters or fewer.",
      "Country code is required.",
    ]);
  });

  it("returns empty groups for an empty list", () => {
    expect(groupFieldErrors([])).toEqual({ byField: {}, summary: [] });
  });
});

describe("fieldLabel", () => {
  it("humanizes camelCase and indexed keys", () => {
    expect(fieldLabel("postalCode")).toBe("Postal code");
    expect(fieldLabel("line1")).toBe("Address");
    expect(fieldLabel("couponCode")).toBe("Coupon code");
    expect(fieldLabel("variants")).toBe("Variants");
  });
});
