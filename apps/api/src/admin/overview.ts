import type { OverviewPeriod, OverviewResponse, SalesChannel } from '@fadenwerk/shared';
import type { Queryable } from '@fadenwerk/db';

const DAY = 24 * 60 * 60 * 1000;

/** The chosen period and the same-length period right before it, both ending "now". Times are UTC. */
export function periodRange(period: OverviewPeriod, now: Date) {
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const days = period === 'today' ? 1 : period === '7d' ? 7 : period === '30d' ? 30 : 90;
  const from = new Date(startOfToday.getTime() - (days - 1) * DAY);
  const length = now.getTime() - from.getTime();
  return { from, to: now, prevFrom: new Date(from.getTime() - length), prevTo: from, bucket: period === 'today' ? 'hour' : 'day' } as const;
}

/**
 * Net revenue: orders that still count (not cancelled, not fully refunded), minus partial refunds from returns.
 * Refunds therefore lower revenue, as CLAUDE.md asks.
 */
const NET_REVENUE = `
  o.total_cents - coalesce((select sum(r.refund_cents) from returns r where r.order_id = o.id and r.status = 'refunded'), 0)`;
const COUNTS = `o.status not in ('cancelled', 'refunded')`;

export interface OverviewRepository {
  get(period: OverviewPeriod, now?: Date): Promise<OverviewResponse>;
}

export function createOverviewRepository(db: Queryable): OverviewRepository {
  async function kpis(from: Date, to: Date) {
    const { rows } = await db.query<{ revenue: number; orders: number; sessions: number; delivered: number; returned: number }>(
      `select
         coalesce(sum(${NET_REVENUE}) filter (where ${COUNTS}), 0)::int as revenue,
         count(*) filter (where o.status <> 'cancelled')::int as orders,
         -- explicit timestamptz: a bare ::date here would make Postgres type $1/$2 as dates and drop today's orders
         (select coalesce(sum(sessions), 0)::int from daily_traffic where day >= ($1::timestamptz)::date and day <= ($2::timestamptz)::date) as sessions,
         count(*) filter (where o.status in ('delivered', 'refunded'))::int as delivered,
         count(*) filter (where o.status in ('delivered', 'refunded') and exists (select 1 from returns r where r.order_id = o.id))::int as returned
       from orders o
       where o.placed_at >= $1::timestamptz and o.placed_at < $2::timestamptz`,
      [from, to],
    );
    const r = rows[0]!;
    return {
      revenue: r.revenue,
      orders: r.orders,
      aov: r.orders ? Math.round(r.revenue / r.orders) : 0,
      conversion: r.sessions ? r.orders / r.sessions : 0,
      returnsRate: r.delivered ? r.returned / r.delivered : 0,
    };
  }

  return {
    async get(period, now = new Date()) {
      const range = periodRange(period, now);
      const [current, previous, series, channels, reasons, lowStock, late, toFulfil] = await Promise.all([
        kpis(range.from, range.to),
        kpis(range.prevFrom, range.prevTo),
        db.query<{ t: Date; revenue: number; previous: number }>(
          `with buckets as (
             select generate_series(date_trunc($3, $1::timestamptz), date_trunc($3, $2::timestamptz), ('1 ' || $3)::interval) as t
           ),
           cur as (
             select date_trunc($3, o.placed_at) as t, sum(${NET_REVENUE})::int as revenue
             from orders o where ${COUNTS} and o.placed_at >= $1 and o.placed_at < $2 group by 1
           ),
           prev as (
             select date_trunc($3, o.placed_at + ($1::timestamptz - $4::timestamptz)) as t, sum(${NET_REVENUE})::int as revenue
             from orders o where ${COUNTS} and o.placed_at >= $4 and o.placed_at < $1 group by 1
           )
           select b.t, coalesce(cur.revenue, 0) as revenue, coalesce(prev.revenue, 0) as previous
           from buckets b left join cur on cur.t = b.t left join prev on prev.t = b.t
           order by b.t`,
          [range.from, range.to, range.bucket, range.prevFrom],
        ),
        db.query<{ channel: SalesChannel; revenue: number; orders: number }>(
          `select o.channel, coalesce(sum(${NET_REVENUE}), 0)::int as revenue, count(*)::int as orders
           from orders o where ${COUNTS} and o.placed_at >= $1 and o.placed_at < $2
           group by o.channel order by revenue desc`,
          [range.from, range.to],
        ),
        db.query<{ reason: string; count: number }>(
          `select ri.reason::text as reason, sum(ri.quantity)::int as count
           from return_items ri join returns r on r.id = ri.return_id
           where r.created_at >= $1 and r.created_at < $2
           group by ri.reason order by count desc`,
          [range.from, range.to],
        ),
        db.query<{ sku: string; product: string; slug: string; colour: string; size: string; available: number }>(
          `with sales as (
             select oi.variant_id, sum(oi.quantity) as sold from order_items oi join orders o on o.id = oi.order_id
             where o.placed_at > now() - interval '30 days' group by oi.variant_id
           )
           select v.sku, p.name as product, p.slug, co.name as colour, s.label as size,
                  (v.stock_on_hand - v.stock_reserved)::int as available
           from variants v
           join products p on p.id = v.product_id and p.published
           join colours co on co.id = v.colour_id
           join sizes s on s.id = v.size_id
           left join sales on sales.variant_id = v.id
           where v.stock_on_hand - v.stock_reserved <= 3
           order by (v.stock_on_hand - v.stock_reserved), coalesce(sales.sold, 0) desc, v.id
           limit 8`,
        ),
        db.query<{ number: string; carrier: string; expected_at: Date }>(
          `select o.number, s.carrier, s.expected_at
           from shipments s join orders o on o.id = s.order_id
           where s.delivered_at is null and s.expected_at < now()
           order by s.expected_at limit 8`,
        ),
        db.query<{ paid: number; packed: number }>(
          `select count(*) filter (where status = 'paid')::int as paid, count(*) filter (where status = 'packed')::int as packed
           from orders where status in ('paid', 'packed')`,
        ),
      ]);

      const channelTotal = channels.rows.reduce((sum, c) => sum + c.revenue, 0);
      const pair = (key: keyof typeof current) => ({ value: current[key], previous: previous[key] });
      return {
        period,
        range: { from: range.from.toISOString(), to: range.to.toISOString() },
        kpis: { revenue: pair('revenue'), orders: pair('orders'), aov: pair('aov'), conversion: pair('conversion'), returnsRate: pair('returnsRate') },
        series: series.rows.map((r) => ({ t: r.t.toISOString(), revenue: r.revenue, previous: r.previous })),
        byChannel: channels.rows.map((c) => ({ ...c, share: channelTotal ? c.revenue / channelTotal : 0 })),
        returnReasons: reasons.rows,
        lowStock: lowStock.rows,
        lateDeliveries: late.rows.map((l) => ({
          number: l.number,
          carrier: l.carrier,
          expectedAt: l.expected_at.toISOString(),
          daysLate: Math.max(1, Math.floor((now.getTime() - l.expected_at.getTime()) / DAY)),
        })),
        toFulfil: toFulfil.rows[0] ?? { paid: 0, packed: 0 },
      };
    },
  };
}
