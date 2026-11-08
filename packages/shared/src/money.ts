/** All money is stored and passed around as integer cents to avoid floating-point errors. */

const formatters = new Map<string, Intl.NumberFormat>();

/** Formats cents as a price, e.g. 5900 → "€59.00". */
export function formatPrice(cents: number, currency = 'EUR', locale = 'en-IE'): string {
  const key = `${locale}|${currency}`;
  let fmt = formatters.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, { style: 'currency', currency });
    formatters.set(key, fmt);
  }
  return fmt.format(cents / 100);
}

/** Whole-percent discount between the original and the current price, e.g. (5900, 7900) → 25. */
export function discountPercent(priceCents: number, compareAtCents: number | null | undefined): number | null {
  if (compareAtCents == null || compareAtCents <= priceCents) return null;
  return Math.round(((compareAtCents - priceCents) / compareAtCents) * 100);
}

/** Free standard delivery from this order subtotal. */
export const FREE_SHIPPING_THRESHOLD_CENTS = 6000;
export const STANDARD_SHIPPING_CENTS = 495;

export function shippingCostCents(subtotalCents: number): number {
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : STANDARD_SHIPPING_CENTS;
}
