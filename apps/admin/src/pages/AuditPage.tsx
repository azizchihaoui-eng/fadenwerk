import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import type { AuditEntry, Paged } from '@fadenwerk/shared';
import { Card, cx, EmptyState, ErrorState, PageHeader, Pagination, SkeletonRows } from '@/components/ui';
import { api, qs } from '@/lib/api';
import { dateTime } from '@/lib/format';
import ui from '@/components/ui.module.scss';
import styles from './pages.module.scss';

/** One audit entry as a plain sentence. */
export function describe(entry: AuditEntry) {
  const d = entry.data as Record<string, string | number | undefined>;
  switch (entry.action) {
    case 'order.status_changed':
      return (
        <>
          Changed <Link to={`/orders/${entry.entityId}`} className="mono">{entry.entityId}</Link> from {d.from} to <b>{d.to}</b>
          {d.note ? <span className={ui.muted}> · “{d.note}”</span> : null}
        </>
      );
    case 'inventory.restocked':
      return (
        <>
          Restocked <span className="mono">{entry.entityId}</span> by <b>+{d.quantity}</b> ({d.before} → {d.after})
          {d.note ? <span className={ui.muted}> · “{d.note}”</span> : null}
        </>
      );
    case 'return.status_changed':
      return (
        <>
          Moved return <Link to={`/returns/${entry.entityId}`} className="mono">{entry.entityId}</Link> from {d.from} to <b>{d.to}</b>
          {d.note ? <span className={ui.muted}> · “{d.note}”</span> : null}
        </>
      );
    case 'shipment.scanned':
      return (
        <>
          Scanned parcel <span className="mono">{entry.entityId}</span> as <b>{String(d.status).replace(/_/g, ' ')}</b>
          {d.order ? (
            <>
              {' '}
              for <Link to={`/orders/${d.order}`} className="mono">{d.order}</Link>
            </>
          ) : null}
        </>
      );
    case 'chat.assigned':
      return <>{d.staffId ? 'Assigned' : 'Unassigned'} chat <Link to={`/chat/${entry.entityId}`}>#{entry.entityId}</Link></>;
    case 'chat.closed':
      return <>Closed chat <Link to={`/chat/${entry.entityId}`}>#{entry.entityId}</Link></>;
    case 'chat.reopened':
      return <>Reopened chat <Link to={`/chat/${entry.entityId}`}>#{entry.entityId}</Link></>;
    case 'staff.signed_in':
      return <>Signed in</>;
    default:
      return (
        <>
          {entry.action} {entry.entityType} {entry.entityId}
        </>
      );
  }
}

export function AuditList({ entries, compact = false }: { entries: AuditEntry[]; compact?: boolean }) {
  return (
    <ol className={cx(styles.audit, compact && styles.auditCompact)}>
      {entries.map((e) => (
        <li key={e.id}>
          <time dateTime={e.at} className={cx(ui.muted, 'tabular')}>
            {dateTime(e.at)}
          </time>
          <span>
            <b>{e.actor ?? 'System'}</b> {describe(e)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function AuditPage() {
  const [params, setParams] = useSearchParams();
  const queryString = qs({ entity: params.get('entity'), page: params.get('page') });
  const query = useQuery({ queryKey: ['audit', queryString], queryFn: () => api<Paged<AuditEntry>>(`/admin/audit${queryString}`), placeholderData: keepPreviousData });
  const data = query.data;
  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };
  return (
    <>
      <PageHeader title="Audit log" description="Every change made by staff: who, what and when. Entries can’t be edited or deleted." />
      <Card>
        <div className={styles.filters}>
          <label className={ui.field}>
            <span className="visually-hidden">Show</span>
            <select className={ui.select} value={params.get('entity') ?? ''} onChange={(e) => set('entity', e.target.value || null)}>
              <option value="">All activity</option>
              <option value="order">Orders</option>
              <option value="variant">Stock</option>
              <option value="return">Returns</option>
              <option value="shipment">Deliveries</option>
              <option value="chat">Chats</option>
              <option value="staff">Sign-ins</option>
            </select>
          </label>
        </div>
        {query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : null}
        {!data && query.isPending ? <SkeletonRows /> : null}
        {data && data.items.length === 0 ? <EmptyState title="No activity yet">Changes to orders and stock will appear here.</EmptyState> : null}
        {data && data.items.length > 0 ? <AuditList entries={data.items} /> : null}
        {data ? <Pagination page={data.page} pageCount={data.pageCount} total={data.total} label="entries" onPage={(p) => set('page', String(p))} /> : null}
      </Card>
    </>
  );
}
