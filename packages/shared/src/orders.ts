export const ORDER_STATUSES = ['paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const SALES_CHANNELS = ['web', 'mobile_web', 'marketplace', 'social'] as const;
export type SalesChannel = (typeof SALES_CHANNELS)[number];

/**
 * The order workflow. An order only moves forward:
 * paid → packed → shipped → delivered → refunded (after a full return).
 * It can be cancelled until it has left the warehouse.
 */
const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  paid: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: ['refunded'],
  cancelled: [],
  refunded: [],
};

export function allowedTransitions(from: OrderStatus): readonly OrderStatus[] {
  return TRANSITIONS[from];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Orders in these states still count towards revenue. */
export function countsAsRevenue(status: OrderStatus): boolean {
  return status !== 'cancelled' && status !== 'refunded';
}
