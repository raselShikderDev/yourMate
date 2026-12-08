import { describe, expect, it } from "vitest";
import {
  generateTotpSecret,
  generateRecoveryCodes,
  hashCode,
  verifyTotp,
} from "../../src/modules/auth/totp.js";

describe("totp", () => {
  it("generates a base32 secret that verifies its own codes", () => {
    const secret = generateTotpSecret();
    expect(typeof secret).toBe("string");
    expect(secret.length).toBeGreaterThan(0);
    const code = hashCode(secret, Date.now());
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotp(secret, code)).toBe(true);
  });

  it("accepts a code within the current time step", () => {
    const secret = generateTotpSecret();
    const code = hashCode(secret, Date.now());
    expect(verifyTotp(secret, code)).toBe(true);
  });

  it("rejects a code from a different secret", () => {
    const a = generateTotpSecret();
    const b = generateTotpSecret();
    const code = hashCode(a, Date.now());
    expect(verifyTotp(b, code)).toBe(false);
  });

  it("rejects a malformed code", () => {
    const secret = generateTotpSecret();
    expect(verifyTotp(secret, "abcdef")).toBe(false);
    expect(verifyTotp(secret, "")).toBe(false);
    expect(verifyTotp(secret, "12345")).toBe(false);
  });

  it("is deterministic for a given secret and timestamp", () => {
    const secret = generateTotpSecret();
    const at = 1_700_000_000_000;
    expect(hashCode(secret, at)).toBe(hashCode(secret, at));
  });

  it("generates the requested number of recovery codes", () => {
    const codes = generateRecoveryCodes(8);
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    codes.forEach((code) => expect(code).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/));
  });
});
