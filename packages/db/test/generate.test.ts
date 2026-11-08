import { beforeAll, describe, expect, it } from 'vitest';
import { canTransition, isWithinReturnWindow, RETURN_WINDOW_DAYS, type OrderStatus } from '@fadenwerk/shared';
import { generateDemoData, type DemoData } from '../src/seed/generate';

const NOW = new Date('2026-11-08T15:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
let data: DemoData;

beforeAll(() => {
  data = generateDemoData({ seed: 42, now: NOW });
});

describe('demo catalogue', () => {
  it('has about 120 products across both departments and unisex', () => {
    expect(data.products.length).toBeGreaterThanOrEqual(110);
    expect(data.products.length).toBeLessThanOrEqual(130);
    const depts = new Set(data.products.map((p) => p.department));
    expect(depts).toEqual(new Set(['women', 'men', 'unisex']));
  });

  it('uses unique slugs and SKUs', () => {
    expect(new Set(data.products.map((p) => p.slug)).size).toBe(data.products.length);
    expect(new Set(data.variants.map((v) => v.sku)).size).toBe(data.variants.length);
  });

  it('gives every product at least one colour and one variant', () => {
    for (const p of data.products) {
      expect(data.product_colours.some((pc) => pc.product_id === p.id)).toBe(true);
      expect(data.variants.some((v) => v.product_id === p.id)).toBe(true);
    }
  });

  it('only marks a product as on sale when the original price is higher', () => {
    const onSale = data.products.filter((p) => p.compare_at_cents !== null);
    expect(onSale.length).toBeGreaterThan(10);
    for (const p of onSale) expect(p.compare_at_cents!).toBeGreaterThan(p.price_cents);
  });

  it('has some sold-out and low-stock sizes, and never negative stock', () => {
    expect(data.variants.some((v) => v.stock_on_hand === 0)).toBe(true);
    expect(data.variants.some((v) => v.stock_on_hand > 0 && v.stock_on_hand <= 3)).toBe(true);
    expect(data.variants.every((v) => v.stock_on_hand >= 0 && v.stock_reserved <= v.stock_on_hand)).toBe(true);
  });

  it('includes new arrivals from the last 30 days', () => {
    const recent = data.products.filter((p) => NOW.getTime() - p.created_at.getTime() < 30 * DAY);
    expect(recent.length).toBeGreaterThanOrEqual(5);
  });
});

describe('demo orders', () => {
  it('covers about six months up to now, never in the future', () => {
    expect(data.orders.length).toBeGreaterThan(8000);
    const times = data.orders.map((o) => o.placed_at.getTime());
    expect(Math.min(...times)).toBeGreaterThanOrEqual(NOW.getTime() - 183 * DAY);
    expect(Math.max(...times)).toBeLessThanOrEqual(NOW.getTime());
  });

  it('has totals that add up', () => {
    const itemsByOrder = Map.groupBy(data.order_items, (i) => i.order_id);
    for (const o of data.orders.slice(0, 500)) {
      const subtotal = (itemsByOrder.get(o.id) ?? []).reduce((s, i) => s + i.unit_price_cents * i.quantity, 0);
      expect(o.subtotal_cents).toBe(subtotal);
      expect(o.total_cents).toBe(o.subtotal_cents + o.shipping_cents);
    }
  });

  it('splits revenue across all four channels, web first', () => {
    const byChannel = Map.groupBy(data.orders, (o) => o.channel);
    const share = (c: string) => (byChannel.get(c as never)?.length ?? 0) / data.orders.length;
    expect(share('web')).toBeGreaterThan(0.38);
    expect(share('web')).toBeLessThan(0.48);
    expect(share('social')).toBeGreaterThan(0.04);
    expect(share('web')).toBeGreaterThan(share('mobile_web'));
  });

  it('only ever moves orders along the allowed status workflow', () => {
    const historyByOrder = Map.groupBy(data.order_status_history, (h) => h.order_id);
    for (const o of data.orders) {
      const steps = historyByOrder.get(o.id)!;
      expect(steps[0]!.from_status).toBeNull();
      expect(steps[0]!.to_status).toBe('paid');
      for (const step of steps.slice(1)) {
        expect(canTransition(step.from_status as OrderStatus, step.to_status)).toBe(true);
      }
      expect(steps[steps.length - 1]!.to_status).toBe(o.status);
    }
  });

  it('has a shipment exactly for orders that have shipped', () => {
    const shipped = new Set(data.shipments.map((s) => s.order_id));
    for (const o of data.orders) {
      const shouldHaveShipment = ['shipped', 'delivered', 'refunded'].includes(o.status);
      expect(shipped.has(o.id)).toBe(shouldHaveShipment);
    }
  });

  it('includes recent orders in every open state and some late deliveries', () => {
    const statuses = new Set(data.orders.map((o) => o.status));
    for (const s of ['paid', 'packed', 'shipped', 'delivered', 'cancelled', 'refunded']) expect(statuses).toContain(s);
    const late = data.shipments.filter((s) => s.delivered_at === null && s.expected_at.getTime() < NOW.getTime());
    expect(late.length).toBeGreaterThan(0);
  });
});

describe('product photos', () => {
  it('only attaches photos to colours the product is sold in, each with licence and credit', () => {
    const colours = new Set(data.product_colours.map((pc) => `${pc.product_id}:${pc.colour_id}`));
    for (const img of data.product_images) {
      expect(colours.has(`${img.product_id}:${img.colour_id}`)).toBe(true);
      expect(img.credit_name.length).toBeGreaterThan(0);
      // The licence matches where the photo comes from; Pixabay photos are stored locally (no hotlinking)
      if (img.source.startsWith('https://pixabay.com/')) {
        expect(img.license).toBe('Pixabay Content License');
        expect(img.url).toMatch(/^\/photos\/pixabay-\d+\.webp$/);
      } else {
        expect(img.source).toMatch(/^https:\/\/unsplash\.com\//);
        expect(img.license).toBe('Unsplash License');
      }
    }
  });
});

describe('stock reservations', () => {
  it('reserves exactly the units of paid and packed orders, never more than on hand', () => {
    const open = new Set(data.orders.filter((o) => o.status === 'paid' || o.status === 'packed').map((o) => o.id));
    const expected = new Map<number, number>();
    for (const i of data.order_items) if (open.has(i.order_id)) expected.set(i.variant_id, (expected.get(i.variant_id) ?? 0) + i.quantity);
    for (const v of data.variants) {
      expect(v.stock_reserved).toBe(expected.get(v.id) ?? 0);
      expect(v.stock_reserved).toBeLessThanOrEqual(v.stock_on_hand);
    }
    expect([...expected.values()].reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  });
});

describe('payments and delivery options', () => {
  it('has one payment per order for the full amount, refunded when the order was', () => {
    const byOrder = new Map(data.payments.map((p) => [p.order_id, p]));
    for (const o of data.orders) {
      const p = byOrder.get(o.id)!;
      expect(p.amount_cents).toBe(o.total_cents);
      expect(p.status).toBe(o.status === 'refunded' ? 'refunded' : 'captured');
      if (p.method === 'card') expect(p.card_last4).toMatch(/^\d{4}$/);
    }
  });

  it('charges express at €9.95 and standard by the free-delivery rule', () => {
    for (const o of data.orders.slice(0, 2000)) {
      if (o.shipping_method === 'express') expect(o.shipping_cents).toBe(995);
      else expect(o.shipping_cents).toBe(o.subtotal_cents >= 6000 ? 0 : 495);
    }
    expect(data.orders.some((o) => o.shipping_method === 'express')).toBe(true);
  });

  it('includes the demo customer with a real order history', () => {
    const demo = data.users.find((u) => u.email === 'demo@fadenwerk.example')!;
    expect(demo).toBeDefined();
    expect(data.orders.filter((o) => o.user_id === demo.id).length).toBeGreaterThan(5);
  });
});

describe('demo returns', () => {
  it('starts every return within 30 days of delivery', () => {
    const shipmentByOrder = new Map(data.shipments.map((s) => [s.order_id, s]));
    expect(data.returns.length).toBeGreaterThan(500);
    for (const r of data.returns) {
      const deliveredAt = shipmentByOrder.get(r.order_id)!.delivered_at;
      expect(isWithinReturnWindow(deliveredAt, r.created_at)).toBe(true);
      expect(r.created_at.getTime() - deliveredAt!.getTime()).toBeLessThanOrEqual(RETURN_WINDOW_DAYS * DAY);
    }
  });

  it('records a refund amount only for refunded returns', () => {
    for (const r of data.returns) {
      if (r.status === 'refunded') expect(r.refund_cents).toBeGreaterThan(0);
      else expect(r.refund_cents).toBeNull();
    }
  });

  it('keeps the overall returns rate realistic for fashion (10–30 %)', () => {
    const delivered = data.orders.filter((o) => o.status === 'delivered' || o.status === 'refunded').length;
    const rate = data.returns.length / delivered;
    expect(rate).toBeGreaterThan(0.1);
    expect(rate).toBeLessThan(0.3);
  });
});

describe('demo chats', () => {
  it('has open conversations waiting for staff and closed history', () => {
    const open = data.chat_conversations.filter((c) => c.status === 'open');
    expect(open.length).toBeGreaterThan(0);
    expect(data.chat_conversations.length).toBeGreaterThan(400);
  });

  it('leaves customer messages unread only in open conversations', () => {
    const openIds = new Set(data.chat_conversations.filter((c) => c.status === 'open').map((c) => c.id));
    for (const m of data.chat_messages) {
      if (m.read_at === null) {
        expect(m.sender).toBe('customer');
        expect(openIds.has(m.conversation_id)).toBe(true);
      }
    }
  });

  it('fills every placeholder in the message text', () => {
    expect(data.chat_messages.every((m) => !/\{\w+\}/.test(m.body))).toBe(true);
  });
});

describe('determinism', () => {
  it('produces identical data for the same seed and date', () => {
    const again = generateDemoData({ seed: 42, now: NOW });
    expect(again.orders.length).toBe(data.orders.length);
    expect(again.orders[100]).toEqual(data.orders[100]);
    expect(again.variants.slice(0, 50)).toEqual(data.variants.slice(0, 50));
  });

  it('labels itself as demo data', () => {
    expect(data.meta.find((m) => m.key === 'demo_data')?.value).toMatchObject({ generated: true });
  });
});

describe('product photos', () => {
  it('sell a photographed product in exactly the colours its photos show', () => {
    const product = data.products.find((p) => p.slug === 'platform-sandal')!;
    const colourIds = data.product_colours.filter((pc) => pc.product_id === product.id).map((pc) => pc.colour_id);
    const images = data.product_images.filter((i) => i.product_id === product.id);
    expect(images.length).toBeGreaterThan(0);
    expect(new Set(images.map((i) => i.colour_id))).toEqual(new Set(colourIds));
  });

  it('adding photos to one product leaves every other product unchanged (prices, stock, colours)', () => {
    const without = generateDemoData({ seed: 42, now: NOW, photos: {} });
    const photographed = new Set(data.product_images.filter((i) => i.credit_name).map((i) => i.product_id));
    const sameFor = (d: DemoData, id: number) => ({
      product: d.products.find((p) => p.id === id),
      colours: d.product_colours.filter((pc) => pc.product_id === id),
      stock: d.variants.filter((v) => v.product_id === id).map((v) => [v.sku, v.stock_on_hand]),
    });
    for (const p of data.products.filter((p) => !photographed.has(p.id))) {
      expect(sameFor(data, p.id)).toEqual(sameFor(without, p.id));
    }
  });
});
