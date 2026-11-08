import { formatPrice, type OrderStatus, type SalesChannel } from '@fadenwerk/shared';

export const money = (cents: number) => formatPrice(cents);

/** Large amounts without cents for KPI tiles: €184,320 */
export const moneyShort = (cents: number) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(cents / 100);

export const number = (n: number) => new Intl.NumberFormat('en-IE').format(n);
export const percent = (ratio: number, digits = 1) => `${(ratio * 100).toFixed(digits)}%`;

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Relative change between two values; null when there's nothing to compare against. */
export function change(value: number, previous: number): number | null {
  if (!previous) return null;
  return (value - previous) / previous;
}

export const CHANNEL_LABEL: Record<SalesChannel, string> = {
  web: 'Web',
  mobile_web: 'Mobile web',
  marketplace: 'Marketplace',
  social: 'Social',
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  paid: 'Paid',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

/** Button text for moving an order to a status. */
export const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  packed: 'Mark as packed',
  shipped: 'Mark as shipped',
  delivered: 'Mark as delivered',
  cancelled: 'Cancel order',
};

export const REASON_LABEL: Record<string, string> = {
  too_small: 'Too small',
  too_big: 'Too big',
  not_as_pictured: 'Not as pictured',
  quality: 'Quality',
  changed_mind: 'Changed mind',
  arrived_late: 'Arrived late',
  wrong_item: 'Wrong item',
  other: 'Other',
};
