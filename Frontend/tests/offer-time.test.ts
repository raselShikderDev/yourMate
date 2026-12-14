import { describe, expect, it } from "vitest";
import { timeLeftLabel } from "@/components/storefront/offer-time";

describe("timeLeftLabel", () => {
  const now = Date.now();

  it("should show '2d 4h' for 2 days 4 hours remaining", () => {
    const twoDaysFourHoursAgo = now - (2 * 24 * 60 * 60 * 1000) - (4 * 60 * 60 * 1000);
    expect(timeLeftLabel(new Date(now + 2 * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000).toISOString(), now)).toBe('2d 4h');
  });

  it("should show '3h 20m' for 3 hours 20 minutes remaining", () => {
    expect(timeLeftLabel(new Date(now + 3 * 60 * 60 * 1000 + 20 * 60 * 1000).toISOString(), now)).toBe('3h 20m');
  });

  it("should show '12m' for 12 minutes remaining", () => {
    expect(timeLeftLabel(new Date(now + 12 * 60 * 1000).toISOString(), now)).toBe('12m');
  });

  it("should show 'Ended' when the offer has expired", () => {
    expect(timeLeftLabel(new Date(now - 1000).toISOString(), now)).toBe('Ended');
  });
});
