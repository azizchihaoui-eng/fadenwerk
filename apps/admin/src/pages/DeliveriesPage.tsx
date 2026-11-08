import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { SHIPMENT_STATUSES, type DeliveriesResponse, type ShipmentStatus } from '@fadenwerk/shared';
import { Card, cx, EmptyState, ErrorState, LatePill, PageHeader, Pagination, SkeletonRows } from '@/components/ui';
import { api, post, qs } from '@/lib/api';
import { date, dateTime, number, percent } from '@/lib/format';
import { useCan } from '@/lib/staff';
import ui from '@/components/ui.module.scss';
import styles from './pages.module.scss';

export const SHIPMENT_LABEL: Record<ShipmentStatus, string> = {
  label_created: 'Label created',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  exception: 'Problem',
};

/** What the warehouse can record next for a parcel (simulated carrier scans). */
const SCANS: Array<{ status: 'in_transit' | 'out_for_delivery' | 'delivered' | 'exception'; label: string }> = [
  { status: 'in_transit', label: 'In transit' },
  { status: 'out_for_delivery', label: 'Out for delivery' },
  { status: 'delivered', label: 'Delivered' },
  { status: 'exception', label: 'Problem (e.g. address not found)' },
];

export function DeliveriesPage() {
  const [params, setParams] = useSearchParams();
  const can = useCan();
  const client = useQueryClient();
  const status = params.get('status') as ShipmentStatus | null;
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [notice, setNotice] = useState<string | null>(null);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('q') ?? '') !== search.trim()) update({ q: search.trim() || null });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const queryString = qs({ status: status ?? undefined, carrier: params.get('carrier'), late: params.get('late'), q: params.get('q'), page: params.get('page') });
  const query = useQuery({
    queryKey: ['deliveries', queryString],
    queryFn: () => api<DeliveriesResponse>(`/admin/deliveries${queryString}`),
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  const scan = useMutation({
    mutationFn: ({ tracking, to }: { tracking: string; orderNumber: string; to: ShipmentStatus }) => post(`/admin/deliveries/${tracking}/scan`, { status: to }),
    onSuccess: (_, { tracking, orderNumber, to }) => {
      setNotice(`${tracking} (${orderNumber}) scanned as “${SHIPMENT_LABEL[to].toLowerCase()}”.${to === 'delivered' ? ' The order is now delivered.' : ''}`);
      client.invalidateQueries({ queryKey: ['deliveries'] });
      client.invalidateQueries({ queryKey: ['orders'] });
      client.invalidateQueries({ queryKey: ['order', orderNumber] });
      client.invalidateQueries({ queryKey: ['overview'] });
    },
    onError: (error) => setNotice(error.message),
  });

  const totalAll = data ? Object.values(data.statusCounts).reduce((a, b) => a + b, 0) : 0;
  const late = params.get('late') === 'true';
  const canScan = can('deliveries.scan');

  return (
    <>
      <PageHeader title="Deliveries" description="Every parcel by carrier and status. Carrier scans are simulated in this demo." />

      {data ? (
        <Card title="Carriers" id="carriers">
          <div className={ui.tableWrap}>
            <table className={ui.table}>
              <caption className="visually-hidden">Parcels per carrier</caption>
              <thead>
                <tr>
                  <th scope="col">Carrier</th>
                  <th scope="col" className={ui.num}>On the way</th>
                  <th scope="col" className={ui.num}>Late now</th>
                  <th scope="col" className={ui.num}>Delivered</th>
                  <th scope="col" className={ui.num}>On time</th>
                </tr>
              </thead>
              <tbody>
                {data.byCarrier.map((c) => (
                  <tr key={c.carrier}>
                    <th scope="row">
                      <button type="button" className={styles.cellLink} onClick={() => update({ carrier: params.get('carrier') === c.carrier ? null : c.carrier })} aria-pressed={params.get('carrier') === c.carrier}>
                        {c.carrier}
                      </button>
                    </th>
                    <td className={ui.num}>{number(c.onTheWay)}</td>
                    <td className={ui.num}>{c.late > 0 ? <b className={styles.lateCount}>{number(c.late)}</b> : '0'}</td>
                    <td className={ui.num}>{number(c.delivered)}</td>
                    <td className={ui.num}>{c.delivered ? percent(c.deliveredOnTime / c.delivered, 0) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <div className={styles.tabs} role="tablist" aria-label="Parcel status">
        <button type="button" role="tab" aria-selected={!status} onClick={() => update({ status: null })}>
          All <span className="tabular">{data ? number(totalAll) : ''}</span>
        </button>
        {SHIPMENT_STATUSES.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={status === s} onClick={() => update({ status: s })}>
            {SHIPMENT_LABEL[s]} <span className="tabular">{data ? number(data.statusCounts[s]) : ''}</span>
          </button>
        ))}
      </div>

      <Card>
        <div className={styles.filters}>
          <label className={ui.field}>
            <span className="visually-hidden">Search parcels</span>
            <input className={ui.input} type="search" placeholder="Tracking or order number" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className={ui.field}>
            <span className="visually-hidden">Carrier</span>
            <select className={ui.select} value={params.get('carrier') ?? ''} onChange={(e) => update({ carrier: e.target.value || null })}>
              <option value="">All carriers</option>
              {data?.byCarrier.map((c) => (
                <option key={c.carrier} value={c.carrier}>
                  {c.carrier}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.checkbox}>
            <input type="checkbox" checked={late} onChange={(e) => update({ late: e.target.checked ? 'true' : null })} />
            Late only
          </label>
        </div>

        {notice ? (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        ) : null}

        {query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : null}
        {!data && query.isPending ? <SkeletonRows /> : null}
        {data && data.items.length === 0 ? <EmptyState title={late ? 'No late parcels' : 'No parcels match these filters'}>{late ? 'Everything is on schedule.' : 'Try another tab or clear the search.'}</EmptyState> : null}

        {data && data.items.length > 0 ? (
          <div className={cx(ui.tableWrap, query.isFetching && styles.refreshing)} aria-busy={query.isFetching}>
            <table className={ui.table}>
              <caption className="visually-hidden">Parcels{status ? `, ${SHIPMENT_LABEL[status].toLowerCase()}` : ''}{late ? ', late only' : ''}</caption>
              <thead>
                <tr>
                  <th scope="col">Parcel</th>
                  <th scope="col">Order</th>
                  <th scope="col">To</th>
                  <th scope="col">Shipped</th>
                  <th scope="col">Expected</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last scan</th>
                  {canScan ? <th scope="col">Record scan</th> : null}
                </tr>
              </thead>
              <tbody>
                {data.items.map((d) => (
                  <tr key={d.trackingNumber}>
                    <td>
                      <span className={styles.customer}>
                        <span className="mono">{d.trackingNumber}</span>
                        <span className={ui.muted}>{d.carrier}</span>
                      </span>
                    </td>
                    <td>
                      <Link to={`/orders/${d.orderNumber}`} className="mono">
                        {d.orderNumber}
                      </Link>
                    </td>
                    <td>{d.city}</td>
                    <td className="tabular">{date(d.shippedAt)}</td>
                    <td className="tabular">{date(d.expectedAt)}</td>
                    <td>
                      <span className={styles.statusCell}>
                        <span className={cx(styles.shipStatus, styles[`ship_${d.status}`])}>{SHIPMENT_LABEL[d.status]}</span>
                        {d.daysLate ? <LatePill label={`${d.daysLate} ${d.daysLate === 1 ? 'day' : 'days'} late`} /> : null}
                      </span>
                    </td>
                    <td>
                      {d.lastEvent ? (
                        <span className={styles.customer}>
                          {d.lastEvent.description}
                          <span className={ui.muted}>
                            {dateTime(d.lastEvent.at)}
                            {d.lastEvent.location ? ` · ${d.lastEvent.location}` : ''}
                          </span>
                        </span>
                      ) : (
                        <span className={ui.muted}>—</span>
                      )}
                    </td>
                    {canScan ? (
                      <td>
                        {d.status !== 'delivered' ? (
                          <select
                            className={cx(ui.select, styles.scanSelect)}
                            aria-label={`Record a carrier scan for ${d.trackingNumber}`}
                            value=""
                            disabled={scan.isPending}
                            onChange={(e) => {
                              const to = e.target.value as ShipmentStatus;
                              if (to) scan.mutate({ tracking: d.trackingNumber, orderNumber: d.orderNumber, to });
                            }}
                          >
                            <option value="">Scan…</option>
                            {SCANS.filter((s) => s.status !== d.status).map((s) => (
                              <option key={s.status} value={s.status}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className={ui.muted}>{d.deliveredAt ? date(d.deliveredAt) : ''}</span>
                        )}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {data ? <Pagination page={data.page} pageCount={data.pageCount} total={data.total} label="parcels" onPage={(p) => update({ page: String(p) })} /> : null}
      </Card>
    </>
  );
}
