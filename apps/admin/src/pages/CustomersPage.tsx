import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import type { CustomerDetail, CustomerRow, Paged } from '@fadenwerk/shared';
import { BackLink, Card, cx, EmptyState, ErrorState, PageHeader, Pagination, SkeletonRows, StatusPill } from '@/components/ui';
import { api, ApiError, qs } from '@/lib/api';
import { date, money, number } from '@/lib/format';
import ui from '@/components/ui.module.scss';
import styles from './pages.module.scss';

export function CustomersPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') ?? '');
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

  const queryString = qs({ q: params.get('q'), sort: params.get('sort'), page: params.get('page') });
  const query = useQuery({ queryKey: ['customers', queryString], queryFn: () => api<Paged<CustomerRow>>(`/admin/customers${queryString}`), placeholderData: keepPreviousData });
  const data = query.data;

  return (
    <>
      <PageHeader title="Customers" description="Customer accounts with their orders and spend. Guests appear on their orders only." />
      <Card>
        <div className={styles.filters}>
          <label className={ui.field}>
            <span className="visually-hidden">Search customers</span>
            <input className={ui.input} type="search" placeholder="Name or e-mail" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label className={cx(ui.field, styles.sortField)}>
            <span className="visually-hidden">Sort</span>
            <select className={ui.select} value={params.get('sort') ?? 'recent'} onChange={(e) => update({ sort: e.target.value === 'recent' ? null : e.target.value })}>
              <option value="recent">Ordered most recently</option>
              <option value="spent">Spent most</option>
              <option value="orders">Most orders</option>
              <option value="name">Name</option>
            </select>
          </label>
        </div>
        {query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : null}
        {!data && query.isPending ? <SkeletonRows /> : null}
        {data && data.items.length === 0 ? <EmptyState title="No customers match">Check the spelling, or search by e-mail.</EmptyState> : null}
        {data && data.items.length > 0 ? (
          <div className={cx(ui.tableWrap, query.isFetching && styles.refreshing)}>
            <table className={ui.table}>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">E-mail</th>
                  <th scope="col" className={ui.num}>Orders</th>
                  <th scope="col" className={ui.num}>Spent</th>
                  <th scope="col">Last order</th>
                  <th scope="col">Customer since</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link to={`/customers/${c.id}`}>{c.name}</Link>
                    </td>
                    <td className={ui.muted}>{c.email}</td>
                    <td className={ui.num}>{number(c.orders)}</td>
                    <td className={ui.num}>{money(c.spent)}</td>
                    <td>{c.lastOrderAt ? date(c.lastOrderAt) : <span className={ui.muted}>Never</span>}</td>
                    <td>{date(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {data ? <Pagination page={data.page} pageCount={data.pageCount} total={data.total} label="customers" onPage={(p) => update({ page: String(p) })} /> : null}
      </Card>
    </>
  );
}

export function CustomerPage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['customer', id], queryFn: () => api<CustomerDetail>(`/admin/customers/${id}`) });
  const c = query.data;
  if (query.isError) {
    return (
      <>
        <BackLink to="/customers">Customers</BackLink>
        {query.error instanceof ApiError && query.error.status === 404 ? <PageHeader title="Customer not found" /> : <ErrorState error={query.error} onRetry={() => query.refetch()} />}
      </>
    );
  }
  if (!c) return <SkeletonRows rows={8} height={56} />;
  return (
    <>
      <BackLink to="/customers">Customers</BackLink>
      <PageHeader title={c.name} description={c.email} />
      <div className={styles.kpis}>
        <div className={styles.kpi}>
          <span className={styles.kpiLabel}>Orders</span>
          <span className={cx(styles.kpiValue, 'tabular')}>{number(c.orders)}</span>
        </div>
        <div className={styles.kpi}>
          <span className={styles.kpiLabel}>Spent</span>
          <span className={cx(styles.kpiValue, 'tabular')}>{money(c.spent)}</span>
        </div>
        <div className={styles.kpi}>
          <span className={styles.kpiLabel}>Average order</span>
          <span className={cx(styles.kpiValue, 'tabular')}>{c.orders ? money(Math.round(c.spent / c.orders)) : '–'}</span>
        </div>
        <div className={styles.kpi}>
          <span className={styles.kpiLabel}>Customer since</span>
          <span className={cx(styles.kpiValue, 'tabular')}>{date(c.createdAt)}</span>
        </div>
      </div>
      <div className={styles.detailGrid}>
        <div className={styles.detailMain}>
          <Card title="Recent orders" id="recent-orders">
            {c.recentOrders.length === 0 ? (
              <p className={ui.muted}>No orders yet.</p>
            ) : (
              <div className={ui.tableWrap}>
                <table className={ui.table}>
                  <thead>
                    <tr>
                      <th scope="col">Order</th>
                      <th scope="col">Placed</th>
                      <th scope="col" className={ui.num}>Items</th>
                      <th scope="col" className={ui.num}>Total</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.recentOrders.map((o) => (
                      <tr key={o.number}>
                        <td>
                          <Link to={`/orders/${o.number}`} className="mono">
                            {o.number}
                          </Link>
                        </td>
                        <td>{date(o.placedAt)}</td>
                        <td className={ui.num}>{o.itemCount}</td>
                        <td className={ui.num}>{money(o.total)}</td>
                        <td>
                          <StatusPill status={o.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
        <div className={styles.detailSide}>
          <Card title="Addresses" id="addresses">
            {c.addresses.length === 0 ? (
              <p className={ui.muted}>No saved addresses.</p>
            ) : (
              c.addresses.map((a) => (
                <address key={a.id} className={styles.address}>
                  {a.isDefault ? <span className="care-label">Default</span> : null}
                  <br />
                  {a.name}
                  <br />
                  {a.line1}
                  <br />
                  {a.postalCode} {a.city}
                </address>
              ))
            )}
          </Card>
          <Card title="Support chats" id="chats">
            <p className={ui.muted}>Chat history appears here with the live chat inbox (next release).</p>
          </Card>
        </div>
      </div>
    </>
  );
}
