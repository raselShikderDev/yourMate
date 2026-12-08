/**
 * Sales-tax calculation for checkout.
 *
 * Money is integer cents; tax is computed from the subtotal and rounded
 * half-up to the nearest cent before it is added to the order total.
 * Tax applies to US destinations only; international orders are not taxed
 * (the demo ships domestically). The rate is configurable so a deployment
 * can point it at its own jurisdiction.
 */

/** Default US sales-tax rate in basis points (7.25%). */
const DEFAULT_US_RATE_BPS = 725;

function usRateBps(): number {
  const raw = process.env.US_TAX_RATE_BPS;
  if (!raw) return DEFAULT_US_RATE_BPS;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : DEFAULT_US_RATE_BPS;
}

/** Round a fractional-cent tax amount half-up to a whole cent. */
export function roundTaxCents(value: number): number {
  return Math.round(value);
}

/**
 * Tax owed on a subtotal, in integer cents, for the given destination country.
 * Only US destinations are taxed.
 */
export function computeTaxCents(subtotalCents: number, country: string): number {
  if (subtotalCents <= 0) return 0;
  if (country !== "US") return 0;
  return roundTaxCents((subtotalCents * usRateBps()) / 10_000);
}
