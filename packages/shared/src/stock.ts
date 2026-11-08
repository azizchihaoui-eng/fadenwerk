/** At or below this many available units, the storefront shows "n left". */
export const LOW_STOCK_THRESHOLD = 3;

export type StockLevel = 'in' | 'low' | 'out';

export interface StockInfo {
  level: StockLevel;
  /** Only set when stock is low, so the exact count of plentiful stock is never exposed. */
  left?: number;
}

/** Units that can still be sold: on hand minus units reserved by open checkouts. */
export function availableUnits(onHand: number, reserved: number): number {
  return Math.max(0, onHand - reserved);
}

export function stockInfo(available: number): StockInfo {
  if (available <= 0) return { level: 'out' };
  if (available <= LOW_STOCK_THRESHOLD) return { level: 'low', left: available };
  return { level: 'in' };
}
