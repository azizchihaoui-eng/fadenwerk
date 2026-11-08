import { z } from 'zod';

export const RETURN_WINDOW_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export const RETURN_STATUSES = ['requested', 'received', 'inspected', 'refunded', 'rejected'] as const;
export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export const RETURN_REASONS = [
  'too_small',
  'too_big',
  'not_as_pictured',
  'quality',
  'changed_mind',
  'arrived_late',
  'wrong_item',
  'other',
] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export const RETURN_REASON_LABELS: Record<ReturnReason, string> = {
  too_small: 'Too small',
  too_big: 'Too big',
  not_as_pictured: 'Looks different from the photos',
  quality: 'Quality not as expected',
  changed_mind: 'Changed my mind',
  arrived_late: 'Arrived too late',
  wrong_item: 'Wrong item sent',
  other: 'Other',
};

/** Last moment a return can be started: 30 days after delivery. */
export function returnDeadline(deliveredAt: Date): Date {
  return new Date(deliveredAt.getTime() + RETURN_WINDOW_DAYS * DAY_MS);
}

/** A return can only be started for delivered items, within 30 days of delivery. */
export function isWithinReturnWindow(deliveredAt: Date | null | undefined, now: Date = new Date()): boolean {
  if (!deliveredAt) return false;
  return now.getTime() >= deliveredAt.getTime() && now.getTime() <= returnDeadline(deliveredAt).getTime();
}

/** Return workflow: requested → received → inspected → refunded | rejected. */
const RETURN_TRANSITIONS: Record<ReturnStatus, readonly ReturnStatus[]> = {
  requested: ['received', 'rejected'],
  received: ['inspected'],
  inspected: ['refunded', 'rejected'],
  refunded: [],
  rejected: [],
};

export function canTransitionReturn(from: ReturnStatus, to: ReturnStatus): boolean {
  return RETURN_TRANSITIONS[from].includes(to);
}

/** How many units of an order line can still be returned (units in a return that wasn't rejected count as used). */
export function returnableQuantity(item: { quantity: number; alreadyReturned: number }): number {
  return Math.max(0, item.quantity - item.alreadyReturned);
}

/** Refund for a return: the price paid for the returned units. Delivery costs are not refunded. */
export function refundAmount(items: ReadonlyArray<{ unitPrice: number; quantity: number }>): number {
  return items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
}

export const returnRequestSchema = z.object({
  items: z
    .array(
      z.object({
        orderItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(10),
        reason: z.enum(RETURN_REASONS, { error: 'Please choose a reason.' }),
        comment: z.string().trim().max(500).optional(),
      }),
    )
    .min(1, { error: 'Choose at least one item to return.' })
    .max(50),
  /** Guests prove the order is theirs with the token from their order link. */
  token: z.string().max(100).optional(),
});
export type ReturnRequestInput = z.infer<typeof returnRequestSchema>;
