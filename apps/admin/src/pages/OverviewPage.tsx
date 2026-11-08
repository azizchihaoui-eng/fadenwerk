import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { OVERVIEW_PERIODS, type OverviewPeriod, type OverviewResponse } from '@fadenwerk/shared';
import { BarList, ChartCard, LineChart, Sparkline } from '@/components/charts';
import { Card, ChannelTag, cx, ErrorState, LatePill, PageHeader, SkeletonRows } from '@/components/ui';

import { api, qs } from '@/lib/api';
import { change, CHANNEL_LABEL, money, moneyShort, number, percent, REASON_LABEL } from '@/lib/format';
import ui from '@/components/ui.module.scss';
import styles from './pages.module.scss';

const PERIOD_LABEL: Record<OverviewPeriod, string> = { today: 'Today', '7d': '7 days', '30d': '30 days', '90d': '90 days' };

interface KpiProps {
  label: string;
  value: string;
  current: number;
  previous: number;
  /** For "returns rate", going down is the good direction. */
  lowerIsBetter?: boolean;
  hint?: string;
  spark?: number[];
}

function KpiTile({ label, value, current, previous, lowerIsBetter, hint, spark }: KpiProps) {
  const delta = change(current, previous);
  const good = delta === null || delta === 0 ? null : lowerIsBetter ? delta < 0 : delta > 0;
  const Icon = delta === null || Math.abs(delta) < 0.0005 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className={styles.kpi}>
      <span className={styles.kpiLabel}>{label}</span>
      <span className={cx(styles.kpiValue, 'tabular')}>{value}</span>
      <span className={cx(styles.kpiDelta, good === true && styles.good, good === false && styles.bad, 'tabular')}>
        <Icon size={14} aria-hidden="true" />
        {delta === null ? 'No earlier data' : `${delta > 0 ? '+' : ''}${(delta * 100).toFixed(1)}%`}
        <span className={styles.vs}> vs previous period</span>
      </span>
      {hint ? <span className={styles.kpiHint}>{hint}</span> : null}
      {spark ? <Sparkline values={spark} /> : null}
    </div>
  );
}

function axisMoney(cents: number) {
  const euros = cents / 100;
  return euros >= 1000 ? `€${(euros / 1000).toFixed(euros >= 10_000 ? 0 : 1)}k` : `€${euros.toFixed(0)}`;
}

export function OverviewPage() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('period');
  const period: OverviewPeriod = OVERVIEW_PERIODS.includes(raw as OverviewPeriod) ? (raw as OverviewPeriod) : '30d';
  const query = useQuery({
    queryKey: ['overview', period],
    queryFn: () => api<OverviewResponse>(`/admin/overview${qs({ period })}`),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const data = query.data;

  const hourly = period === 'today';
  const points =
    data?.series.map((p) => {
      const d = new Date(p.t);
      return {
        label: hourly ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
        longLabel: hourly
          ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
          : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }),
        value: p.revenue,
        previous: p.previous,
      };
    }) ?? [];

  const best = data?.byChannel[0];
  const revenueChange = data ? change(data.kpis.revenue.value, data.kpis.revenue.previous) : null;

  return (
    <>
      <PageHeader
        title="Overview"
        description={data ? `Net revenue after refunds, ${PERIOD_LABEL[period].toLowerCase()} compared with the period before. Times in UTC.` : undefined}
        actions={
          <div className={styles.segmented} role="group" aria-label="Period">
            {OVERVIEW_PERIODS.map((p) => (
              <button key={p} type="button" aria-pressed={p === period} onClick={() => setParams(p === '30d' ? {} : { period: p })}>
                {PERIOD_LABEL[p]}
              </button>
            ))}
          </div>
        }
      />

      {query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : null}
      {!data && query.isPending ? <SkeletonRows rows={6} height={90} /> : null}

      {data ? (
        <div className={cx(styles.overview, query.isFetching && styles.refreshing)} aria-busy={query.isFetching}>
          <div className={styles.kpis}>
            <KpiTile label="Revenue" value={moneyShort(data.kpis.revenue.value)} current={data.kpis.revenue.value} previous={data.kpis.revenue.previous} spark={data.series.map((s) => s.revenue)} />
            <KpiTile label="Orders" value={number(data.kpis.orders.value)} current={data.kpis.orders.value} previous={data.kpis.orders.previous} />
            <KpiTile label="Average order value" value={money(data.kpis.aov.value)} current={data.kpis.aov.value} previous={data.kpis.aov.previous} />
            <KpiTile label="Conversion" value={percent(data.kpis.conversion.value, 2)} current={data.kpis.conversion.value} previous={data.kpis.conversion.previous} hint="Orders ÷ visits" />
            <KpiTile label="Returns rate" value={percent(data.kpis.returnsRate.value)} current={data.kpis.returnsRate.value} previous={data.kpis.returnsRate.previous} lowerIsBetter hint="Delivered orders with a return" />
          </div>

          <nav className={styles.fulfil} aria-label="To fulfil">
            <span className={styles.fulfilTitle}>To fulfil now</span>
            <Link to="/orders?status=paid">
              <b className="tabular">{number(data.toFulfil.paid)}</b> paid, waiting to be packed
            </Link>
            <Link to="/orders?status=packed">
              <b className="tabular">{number(data.toFulfil.packed)}</b> packed, waiting to ship
            </Link>
          </nav>

          <div className={styles.overviewGrid}>
            <ChartCard
              id="revenue-chart"
              title="Revenue over time"
              summary={`${moneyShort(data.kpis.revenue.value)} in total, ${revenueChange === null ? 'no earlier period to compare' : `${revenueChange >= 0 ? 'up' : 'down'} ${Math.abs(revenueChange * 100).toFixed(1)}% on the previous period`}.`}
              chart={<LineChart points={points} format={axisMoney} summary={`Revenue per ${hourly ? 'hour' : 'day'}, this period against the previous one.`} />}
              table={
                <table className={ui.table}>
                  <thead>
                    <tr>
                      <th scope="col">{hourly ? 'Hour' : 'Day'}</th>
                      <th scope="col" className={ui.num}>Revenue</th>
                      <th scope="col" className={ui.num}>Previous period</th>
                    </tr>
                  </thead>
                  <tbody>
                    {points.map((p) => (
                      <tr key={p.longLabel}>
                        <td>{p.longLabel}</td>
                        <td className={ui.num}>{money(p.value)}</td>
                        <td className={ui.num}>{money(p.previous)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              }
            />

            <ChartCard
              id="channel-chart"
              title="Revenue by channel"
              summary={best ? `${CHANNEL_LABEL[best.channel]} brings in the most: ${percent(best.share)} of revenue.` : 'No orders in this period.'}
              chart={
                <BarList
                  format={moneyShort}
                  rows={data.byChannel.map((c) => ({
                    key: c.channel,
                    label: <ChannelTag channel={c.channel} />,
                    value: c.revenue,
                    share: c.share,
                    colour: `var(--ch-${c.channel.replace('_', '-')})`,
                  }))}
                />
              }
              table={
                <table className={ui.table}>
                  <thead>
                    <tr>
                      <th scope="col">Channel</th>
                      <th scope="col" className={ui.num}>Revenue</th>
                      <th scope="col" className={ui.num}>Orders</th>
                      <th scope="col" className={ui.num}>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byChannel.map((c) => (
                      <tr key={c.channel}>
                        <td>{CHANNEL_LABEL[c.channel]}</td>
                        <td className={ui.num}>{money(c.revenue)}</td>
                        <td className={ui.num}>{number(c.orders)}</td>
                        <td className={ui.num}>{percent(c.share)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              }
            />

            <ChartCard
              id="reasons-chart"
              title="Return reasons"
              summary={data.returnReasons[0] ? `Most common: ${REASON_LABEL[data.returnReasons[0].reason]?.toLowerCase()}.` : 'No returns started in this period.'}
              chart={
                <BarList
                  format={(v) => `${number(v)} items`}
                  colour="var(--a-ink-muted)"
                  rows={data.returnReasons.map((r) => ({ key: r.reason, label: REASON_LABEL[r.reason] ?? r.reason, value: r.count }))}
                />
              }
              table={
                <table className={ui.table}>
                  <thead>
                    <tr>
                      <th scope="col">Reason</th>
                      <th scope="col" className={ui.num}>Items</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.returnReasons.map((r) => (
                      <tr key={r.reason}>
                        <td>{REASON_LABEL[r.reason] ?? r.reason}</td>
                        <td className={ui.num}>{number(r.count)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              }
            />

            <Card title="Low stock" id="low-stock" action={<Link to="/inventory?low=true" className={styles.cardLink}>Inventory</Link>}>
              {data.lowStock.length === 0 ? (
                <p className={ui.muted}>Nothing is running low.</p>
              ) : (
                <ul className={styles.attention}>
                  {data.lowStock.map((s) => (
                    <li key={s.sku}>
                      <Link to={`/inventory?q=${encodeURIComponent(s.sku)}`}>
                        <span>
                          {s.product}
                          <span className={ui.muted}>
                            {' '}
                            · {s.colour} · {s.size}
                          </span>
                        </span>
                        <span className={cx('care-label', s.available <= 0 ? styles.out : styles.low)}>{s.available <= 0 ? 'Sold out' : `${s.available} left`}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Late deliveries" id="late" action={<Link to="/orders?late=true" className={styles.cardLink}>All late</Link>}>
              {data.lateDeliveries.length === 0 ? (
                <p className={ui.muted}>Every parcel is on time.</p>
              ) : (
                <ul className={styles.attention}>
                  {data.lateDeliveries.map((l) => (
                    <li key={l.number}>
                      <Link to={`/orders/${l.number}`}>
                        <span>
                          <span className="mono">{l.number}</span>
                          <span className={ui.muted}> · {l.carrier}</span>
                        </span>
                        <LatePill label={`${l.daysLate} ${l.daysLate === 1 ? 'day' : 'days'} late`} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      ) : null}
    </>
  );
}
