import { createHmac, randomBytes, randomInt, createHash } from "node:crypto";

/**
 * RFC 6238 TOTP (time-based one-time password) with the RFC 4226 HOTP
 * truncation, using the platform CSPRNG for secret generation. No external
 * dependency: the HMAC-SHA1 and base32 primitives come from node:crypto.
 *
 * Codes are 6 digits over a 30-second step with a ±1 step verification window
 * to tolerate clock drift.
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_SECONDS = 30;
const CODE_DIGITS = 6;
const WINDOW_STEPS = 1;

/** Generate a random TOTP secret, base32-encoded. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

/** Generate human-friendly recovery codes ("XXXX-XXXX"). */
export function generateRecoveryCodes(count = 8): string[] {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const chars = Array.from({ length: 8 }, () => alphabet[randomInt(0, alphabet.length)]);
    codes.push(`${chars.slice(0, 4).join("")}-${chars.slice(4).join("")}`);
  }
  return codes;
}

/** Compute the 6-digit code for a secret at the given time (ms). */
export function hashCode(secret: string, atMs: number): string {
  const key = base32Decode(secret);
  const counter = Math.floor(atMs / 1000 / STEP_SECONDS);
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeUInt32BE(Math.floor(counter / 0x1_0000_0000), 0);
  counterBuffer.writeUInt32BE(counter >>> 0, 4);

  const hmac = createHmac("sha1", key).update(counterBuffer).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  const otp = binary % 10 ** CODE_DIGITS;
  return String(otp).padStart(CODE_DIGITS, "0");
}

/**
 * Verify a code against a secret, accepting the current step and ±1 step for
 * clock drift. Comparison is timing-safe.
 */
export function verifyTotp(secret: string, code: string): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  const now = Date.now();
  for (let drift = -WINDOW_STEPS; drift <= WINDOW_STEPS; drift += 1) {
    const candidate = hashCode(secret, now + drift * STEP_SECONDS * 1000);
    if (timingSafeEqual(candidate, code)) return true;
  }
  return false;
}

/** Check a recovery code against a stored hashed code. */
export function verifyRecoveryCode(code: string, hashed: string): boolean {
  return timingSafeEqual(hashRecoveryCode(code), hashed);
}

/** Hash a recovery code for storage (the raw code is shown only once). */
export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return createHash("sha256").update(a).digest().equals(createHash("sha256").update(b).digest());
}

function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(input: string): Buffer {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of input.replace(/=+$/, "").toUpperCase()) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}
