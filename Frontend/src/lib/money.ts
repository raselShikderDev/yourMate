const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(cents: number): string {
  if (!Number.isInteger(cents) || cents < 0 || cents > 2_147_483_647) {
    throw new RangeError("Expected nonnegative USD cents within the database Int range.");
  }
  // Convert only at the display boundary. All calculations stay in cents.
  return USD.format(cents / 100);
}