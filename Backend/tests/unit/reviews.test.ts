import { describe, expect, it } from "vitest";
import { reviewInputSchema } from "../../src/modules/reviews/schemas.js";

describe("review input", () => {
  it("accepts a rating between 1 and 5 with optional text", () => {
    const parsed = reviewInputSchema.parse({ rating: 4, title: "Good", body: "Solid." });
    expect(parsed).toEqual({ rating: 4, title: "Good", body: "Solid." });
  });

  it("accepts a bare rating with no text", () => {
    expect(reviewInputSchema.parse({ rating: 1 })).toEqual({ rating: 1, title: undefined, body: undefined });
  });

  it("rejects a rating below 1", () => {
    expect(() => reviewInputSchema.parse({ rating: 0 })).toThrow();
  });

  it("rejects a rating above 5", () => {
    expect(() => reviewInputSchema.parse({ rating: 6 })).toThrow();
  });

  it("rejects a non-integer rating", () => {
    expect(() => reviewInputSchema.parse({ rating: 4.5 })).toThrow();
  });
});
