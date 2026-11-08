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
