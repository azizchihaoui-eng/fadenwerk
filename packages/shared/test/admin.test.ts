import { describe, expect, it } from 'vitest';
import { adminOrdersQuerySchema, can, canTransition, permissionForTransition, permissionsFor, stockEffect } from '../src';

describe('staff permissions', () => {
  it('lets admins do everything', () => {
    for (const p of permissionsFor('admin')) expect(can('admin', p)).toBe(true);
  });

  it('lets the warehouse fulfil and restock, but not cancel or see customers', () => {
    expect(can('warehouse', 'orders.fulfil')).toBe(true);
    expect(can('warehouse', 'inventory.restock')).toBe(true);
    expect(can('warehouse', 'orders.cancel')).toBe(false);
    expect(can('warehouse', 'customers.view')).toBe(false);
    expect(can('warehouse', 'overview.view')).toBe(false);
  });

  it('lets support cancel and help customers, but not touch stock', () => {
    expect(can('support', 'orders.cancel')).toBe(true);
    expect(can('support', 'customers.view')).toBe(true);
    expect(can('support', 'orders.fulfil')).toBe(false);
    expect(can('support', 'inventory.restock')).toBe(false);
  });

  it('gives customers and unknown roles nothing', () => {
    expect(can('customer', 'orders.view')).toBe(false);
    expect(can('root', 'orders.view')).toBe(false);
  });

  it('maps status changes to the permission they need', () => {
    expect(permissionForTransition('packed')).toBe('orders.fulfil');
    expect(permissionForTransition('delivered')).toBe('orders.fulfil');
    expect(permissionForTransition('cancelled')).toBe('orders.cancel');
    expect(permissionForTransition('refunded')).toBeNull();
  });
});

describe('stock movements on status changes', () => {
  it('takes shipped units out of on-hand and reserved together', () => {
    expect(stockEffect('packed', 'shipped')).toEqual({ onHand: -1, reserved: -1 });
  });

  it('releases the reservation when an unshipped order is cancelled', () => {
    expect(stockEffect('paid', 'cancelled')).toEqual({ onHand: 0, reserved: -1 });
    expect(stockEffect('packed', 'cancelled')).toEqual({ onHand: 0, reserved: -1 });
  });

  it('leaves stock alone for packing and delivery', () => {
    expect(stockEffect('paid', 'packed')).toEqual({ onHand: 0, reserved: 0 });
    expect(stockEffect('shipped', 'delivered')).toEqual({ onHand: 0, reserved: 0 });
  });

  it('never releases stock for a change the workflow forbids', () => {
    expect(canTransition('shipped', 'cancelled')).toBe(false);
  });
});

describe('admin order filters', () => {
  it('parses status and channel lists from the URL', () => {
    const q = adminOrdersQuerySchema.parse({ status: 'paid,packed', channel: 'web', late: 'true', page: '2' });
    expect(q).toMatchObject({ status: ['paid', 'packed'], channel: ['web'], late: true, page: 2, sort: 'newest' });
  });

  it('rejects unknown statuses', () => {
    expect(adminOrdersQuerySchema.safeParse({ status: 'lost' }).success).toBe(false);
  });
});
