import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ORDER_STATUSES, SALES_CHANNELS, type AdminOrdersResponse, type OrderStatus } from '@fadenwerk/shared';
import { Button, Card, ChannelTag, cx, EmptyState, ErrorState, LatePill, PageHeader, Pagination, SkeletonRows, StatusPill } from '@/components/ui';
import { api, post, qs } from '@/lib/api';
import { CHANNEL_LABEL, dateTime, money, number, STATUS_LABEL } from '@/lib/format';
import { useCan } from '@/lib/staff';
import ui from '@/components/ui.module.scss';
import styles from './pages.module.scss';

/** Which bulk step makes sense on each tab. */
const NEXT: Partial<Record<OrderStatus, 'packed' | 'shipped' | 'delivered'>> = { paid: 'packed', packed: 'shipped', shipped: 'delivered' };

export function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const can = useCan();
  const client = useQueryClient();
  const status = params.get('status') as OrderStatus | null;
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
    setSelected(new Set());
  };

  // Search as you type, a moment after typing stops
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('q') ?? '') !== search.trim()) update({ q: search.trim() || null });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const queryString = qs({
    status: status ?? undefined,
    channel: params.get('channel'),
    q: params.get('q'),
    late: params.get('late'),
    sort: params.get('sort'),
    page: params.get('page'),
  });
  const query = useQuery({
    queryKey: ['orders', queryString],
    queryFn: () => api<AdminOrdersResponse>(`/admin/orders${queryString}`),
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  const bulkTo = status ? NEXT[status] : undefined;
  const bulk = useMutation({
    mutationFn: (to: 'packed' | 'shipped' | 'delivered') =>
      post<{ changed: number; results: Array<{ number: string; ok: boolean; message?: string }> }>('/admin/orders/bulk-status', { numbers: [...selected], to }),
    onSuccess: (res, to) => {
      const failed = res.results.filter((r) => !r.ok);
      setNotice(`${res.changed} ${res.changed === 1 ? 'order' : 'orders'} marked as ${to}.${failed.length ? ` ${failed.length} could not be changed: ${failed.map((f) => f.number).join(', ')}.` : ''}`);
      setSelected(new Set());
      client.invalidateQueries({ queryKey: ['orders'] });
      client.invalidateQueries({ queryKey: ['overview'] });
    },
  });

  const selectable = !!bulkTo && can('orders.fulfil');
  const pageNumbers = data?.items.map((o) => o.number) ?? [];
  const allSelected = pageNumbers.length > 0 && pageNumbers.every((n) => selected.has(n));
  const toggle = (n: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });

  const totalAll = data ? Object.values(data.statusCounts).reduce((a, b) => a + b, 0) : 0;

  return (
    <>
      <PageHeader title="Orders" description="Every order, with its place in the workflow: paid → packed → shipped → delivered." />

      <div className={styles.tabs} role="tablist" aria-label="Order status">
        <button type="button" role="tab" aria-selected={!status} onClick={() => update({ status: null })}>
          All <span className="tabular">{data ? number(totalAll) : ''}</span>
        </button>
        {ORDER_STATUSES.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={status === s} onClick={() => update({ status: s })}>
            {STATUS_LABEL[s]} <span className="tabular">{data ? number(data.statusCounts[s]) : ''}</span>
          </button>
        ))}
      </div>

      <Card>
        <div className={styles.filters}>
          <label className={ui.field}>
            <span className="visually-hidden">Search orders</span>
            <input className={ui.input} type="search" placeholder="Order number, name or e-mail" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className={ui.field}>
            <span className="visually-hidden">Channel</span>
            <select className={ui.select} value={params.get('channel') ?? ''} onChange={(e) => update({ channel: e.target.value || null })}>
              <option value="">All channels</option>
              {SALES_CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {CHANNEL_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.checkbox}>
            <input type="checkbox" checked={params.get('late') === 'true'} onChange={(e) => update({ late: e.target.checked ? 'true' : null })} />
            Late deliveries only
          </label>
          <label className={cx(ui.field, styles.sortField)}>
            <span className="visually-hidden">Sort</span>
            <select className={ui.select} value={params.get('sort') ?? 'newest'} onChange={(e) => update({ sort: e.target.value === 'newest' ? null : e.target.value })}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="total-desc">Highest total</option>
              <option value="total-asc">Lowest total</option>
            </select>
          </label>
        </div>

        {notice ? (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        ) : null}

        {selectable && selected.size > 0 ? (
          <div className={styles.bulkBar} role="region" aria-label="Bulk actions">
            <span className="tabular">{selected.size} selected</span>
            <Button variant="primary" size="sm" onClick={() => bulk.mutate(bulkTo!)} disabled={bulk.isPending}>
              {bulk.isPending ? 'Updating…' : `Mark ${selected.size} as ${bulkTo}`}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              Clear selection
            </Button>
          </div>
        ) : null}

        {query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : null}
        {!data && query.isPending ? <SkeletonRows /> : null}
        {data && data.items.length === 0 ? <EmptyState title="No orders match these filters">Try another tab or clear the search.</EmptyState> : null}

        {data && data.items.length > 0 ? (
          <div className={cx(ui.tableWrap, query.isFetching && styles.refreshing)} aria-busy={query.isFetching}>
            <table className={ui.table}>
              <caption className="visually-hidden">Orders, {status ? STATUS_LABEL[status].toLowerCase() : 'all statuses'}</caption>
              <thead>
                <tr>
                  {selectable ? (
                    <th scope="col">
                      <input
                        type="checkbox"
                        aria-label="Select all orders on this page"
                        checked={allSelected}
                        onChange={() => setSelected(allSelected ? new Set() : new Set(pageNumbers))}
                      />
                    </th>
                  ) : null}
                  <th scope="col">Order</th>
                  <th scope="col">Placed</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Channel</th>
                  <th scope="col" className={ui.num}>Items</th>
                  <th scope="col" className={ui.num}>Total</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((o) => (
                  <tr key={o.number} className={selected.has(o.number) ? ui.rowSelected : undefined}>
                    {selectable ? (
                      <td>
                        <input type="checkbox" aria-label={`Select ${o.number}`} checked={selected.has(o.number)} onChange={() => toggle(o.number)} />
                      </td>
                    ) : null}
                    <td>
                      <Link to={`/orders/${o.number}`} className="mono">
                        {o.number}
                      </Link>
                      {o.shippingMethod === 'express' ? <span className={styles.express}>Express</span> : null}
                    </td>
                    <td>{dateTime(o.placedAt)}</td>
                    <td>
                      <span className={styles.customer}>
                        {o.customer.name}
                        <span className={ui.muted}>{o.customer.id ? o.customer.email : `${o.customer.email} · guest`}</span>
                      </span>
                    </td>
                    <td>
                      <ChannelTag channel={o.channel} />
                    </td>
                    <td className={ui.num}>{o.itemCount}</td>
                    <td className={ui.num}>{money(o.total)}</td>
                    <td>
                      <span className={styles.statusCell}>
                        <StatusPill status={o.status} />
                        {o.late ? <LatePill /> : null}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {data ? <Pagination page={data.page} pageCount={data.pageCount} total={data.total} label="orders" onPage={(p) => update({ page: String(p) })} /> : null}
      </Card>
    </>
  );
}
