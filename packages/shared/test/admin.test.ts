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

describe('returns and chat rules', () => {
  it('lets the warehouse receive and inspect, and support refund or reject', async () => {
    const { can, permissionForReturnTransition } = await import('../src');
    expect(permissionForReturnTransition('received')).toBe('returns.handle');
    expect(permissionForReturnTransition('refunded')).toBe('returns.decide');
    expect(can('warehouse', 'returns.handle')).toBe(true);
    expect(can('warehouse', 'returns.decide')).toBe(false);
    expect(can('support', 'returns.decide')).toBe(true);
    expect(can('support', 'returns.handle')).toBe(false);
    expect(can('support', 'chat.reply')).toBe(true);
    expect(can('warehouse', 'chat.reply')).toBe(false);
  });

  it('counts returnable units and refunds the price paid, not delivery', async () => {
    const { returnableQuantity, refundAmount } = await import('../src');
    expect(returnableQuantity({ quantity: 2, alreadyReturned: 0 })).toBe(2);
    expect(returnableQuantity({ quantity: 2, alreadyReturned: 2 })).toBe(0);
    expect(returnableQuantity({ quantity: 1, alreadyReturned: 3 })).toBe(0);
    expect(refundAmount([{ unitPrice: 5900, quantity: 2 }, { unitPrice: 3200, quantity: 1 }])).toBe(15000);
  });

  it('asks for a reason when rejecting a return', async () => {
    const { returnStatusChangeSchema } = await import('../src');
    expect(returnStatusChangeSchema.safeParse({ to: 'rejected' }).success).toBe(false);
    expect(returnStatusChangeSchema.safeParse({ to: 'rejected', note: 'Worn, tags removed' }).success).toBe(true);
    expect(returnStatusChangeSchema.safeParse({ to: 'received' }).success).toBe(true);
  });

  it('validates a return request and a chat start', async () => {
    const { returnRequestSchema, startChatSchema } = await import('../src');
    expect(returnRequestSchema.safeParse({ items: [] }).success).toBe(false);
    expect(returnRequestSchema.safeParse({ items: [{ orderItemId: 1, quantity: 1, reason: 'too_small' }] }).success).toBe(true);
    expect(returnRequestSchema.safeParse({ items: [{ orderItemId: 1, quantity: 1, reason: 'bored' }] }).success).toBe(false);
    const chat = startChatSchema.parse({ name: 'Lena', email: '', orderNumber: ' fw-10001 ', message: 'Hi!' });
    expect(chat).toMatchObject({ name: 'Lena', email: undefined, orderNumber: 'FW-10001' });
    expect(startChatSchema.safeParse({ name: 'Lena', message: '   ' }).success).toBe(false);
  });
});

describe('read-only viewer role', () => {
  it('can open every back-office page', () => {
    for (const p of ['overview.view', 'orders.view', 'inventory.view', 'customers.view', 'audit.view', 'deliveries.view', 'returns.view', 'chat.view', 'team.view'] as const) {
      expect(can('viewer', p), p).toBe(true);
    }
  });

  it('can change nothing', () => {
    for (const p of ['orders.fulfil', 'orders.cancel', 'inventory.restock', 'deliveries.scan', 'returns.handle', 'returns.decide', 'chat.reply'] as const) {
      expect(can('viewer', p), p).toBe(false);
    }
  });

  it('sees the team but not who signed in when: that stays with admins', () => {
    expect(can('viewer', 'team.activity')).toBe(false);
    expect(can('support', 'team.activity')).toBe(false);
    expect(can('admin', 'team.activity')).toBe(true);
  });
});
