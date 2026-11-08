import { describe, expect, it } from 'vitest';
import {
  allowedTransitions,
  availableUnits,
  canTransition,
  canTransitionReturn,
  countsAsRevenue,
  discountPercent,
  formatPrice,
  isWithinReturnWindow,
  ORDER_STATUSES,
  returnDeadline,
  shippingCostCents,
  stockInfo,
} from '../src';

describe('money', () => {
  it('formats cents as euros', () => {
    expect(formatPrice(5900)).toBe('€59.00');
    expect(formatPrice(14550)).toBe('€145.50');
    expect(formatPrice(0)).toBe('€0.00');
  });

  it('computes a whole-percent discount only when there is a higher original price', () => {
    expect(discountPercent(5900, 7900)).toBe(25);
    expect(discountPercent(7900, null)).toBeNull();
    expect(discountPercent(7900, 7900)).toBeNull();
    expect(discountPercent(7900, 5900)).toBeNull();
  });

  it('gives free delivery from €60', () => {
    expect(shippingCostCents(5999)).toBe(495);
    expect(shippingCostCents(6000)).toBe(0);
  });
});

describe('stock', () => {
  it('subtracts reserved units and never goes below zero', () => {
    expect(availableUnits(10, 3)).toBe(7);
    expect(availableUnits(2, 5)).toBe(0);
  });

  it('reports low stock with a count, plenty of stock without one', () => {
    expect(stockInfo(0)).toEqual({ level: 'out' });
    expect(stockInfo(1)).toEqual({ level: 'low', left: 1 });
    expect(stockInfo(3)).toEqual({ level: 'low', left: 3 });
    expect(stockInfo(4)).toEqual({ level: 'in' });
  });
});

describe('order workflow', () => {
  it('moves forward along paid → packed → shipped → delivered', () => {
    expect(canTransition('paid', 'packed')).toBe(true);
    expect(canTransition('packed', 'shipped')).toBe(true);
    expect(canTransition('shipped', 'delivered')).toBe(true);
  });

  it('never skips a step or moves backwards', () => {
    expect(canTransition('paid', 'shipped')).toBe(false);
    expect(canTransition('paid', 'delivered')).toBe(false);
    expect(canTransition('shipped', 'packed')).toBe(false);
    expect(canTransition('delivered', 'paid')).toBe(false);
  });

  it('allows cancelling only before the parcel has shipped', () => {
    expect(canTransition('paid', 'cancelled')).toBe(true);
    expect(canTransition('packed', 'cancelled')).toBe(true);
    expect(canTransition('shipped', 'cancelled')).toBe(false);
    expect(canTransition('delivered', 'cancelled')).toBe(false);
  });

  it('refunds only delivered orders, and final states have no way out', () => {
    expect(canTransition('delivered', 'refunded')).toBe(true);
    expect(canTransition('shipped', 'refunded')).toBe(false);
    expect(allowedTransitions('cancelled')).toEqual([]);
    expect(allowedTransitions('refunded')).toEqual([]);
  });

  it('excludes cancelled and refunded orders from revenue', () => {
    const counted = ORDER_STATUSES.filter(countsAsRevenue);
    expect(counted).toEqual(['paid', 'packed', 'shipped', 'delivered']);
  });
});

describe('returns', () => {
  const delivered = new Date('2026-10-01T12:00:00Z');

  it('allows a return up to 30 days after delivery', () => {
    expect(returnDeadline(delivered).toISOString()).toBe('2026-10-31T12:00:00.000Z');
    expect(isWithinReturnWindow(delivered, new Date('2026-10-01T12:00:00Z'))).toBe(true);
    expect(isWithinReturnWindow(delivered, new Date('2026-10-31T12:00:00Z'))).toBe(true);
  });

  it('rejects returns after the window, before delivery, or for undelivered orders', () => {
    expect(isWithinReturnWindow(delivered, new Date('2026-10-31T12:00:01Z'))).toBe(false);
    expect(isWithinReturnWindow(delivered, new Date('2026-09-30T12:00:00Z'))).toBe(false);
    expect(isWithinReturnWindow(null, new Date())).toBe(false);
  });

  it('follows requested → received → inspected → refunded | rejected', () => {
    expect(canTransitionReturn('requested', 'received')).toBe(true);
    expect(canTransitionReturn('received', 'inspected')).toBe(true);
    expect(canTransitionReturn('inspected', 'refunded')).toBe(true);
    expect(canTransitionReturn('inspected', 'rejected')).toBe(true);
    expect(canTransitionReturn('requested', 'refunded')).toBe(false);
    expect(canTransitionReturn('refunded', 'requested')).toBe(false);
  });
});
