import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { CheckCircle2, CircleDot, PackageCheck, RotateCcw, SearchCheck, XCircle, type LucideIcon } from 'lucide-react';
import { RETURN_STEP_STATUSES, returnDeadline, type AdminReturnDetail, type AdminReturnsResponse } from '@fadenwerk/shared';
import { BarList, ChartCard } from '@/components/charts';
import { BackLink, Button, Card, cx, EmptyState, ErrorState, PageHeader, Pagination, SkeletonRows, StatusPill } from '@/components/ui';
import { api, ApiError, post, qs } from '@/lib/api';
import { date, dateTime, money, number, REASON_LABEL } from '@/lib/format';
import ui from '@/components/ui.module.scss';
import styles from './pages.module.scss';
import { AuditList } from './AuditPage';

type ReturnStatus = (typeof RETURN_STEP_STATUSES)[number];

export const RETURN_LABEL: Record<ReturnStatus, string> = {
  requested: 'Requested',
  received: 'Received',
  inspected: 'Inspected',
  refunded: 'Refunded',
  rejected: 'Rejected',
};

const RETURN_ICON: Record<ReturnStatus, LucideIcon> = {
  requested: CircleDot,
  received: PackageCheck,
  inspected: SearchCheck,
  refunded: CheckCircle2,
  rejected: XCircle,
};

const ACTION: Record<Exclude<ReturnStatus, 'requested'>, string> = {
  received: 'Mark parcel received',
  inspected: 'Mark as inspected',
  refunded: 'Refund',
  rejected: 'Reject',
};

/** Icon + text + colour, like order statuses. */
export function ReturnPill({ status }: { status: ReturnStatus }) {
  const Icon = RETURN_ICON[status];
  return (
    <span className={cx(ui.pill, styles[`return_${status}`])}>
      <Icon size={13} aria-hidden="true" />
      {RETURN_LABEL[status]}
    </span>
  );
}

export function ReturnsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') as ReturnStatus | null;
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

  const queryString = qs({ status: status ?? undefined, q: params.get('q'), page: params.get('page') });
  const query = useQuery({
    queryKey: ['returns', queryString],
    queryFn: () => api<AdminReturnsResponse>(`/admin/returns${queryString}`),
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const totalAll = data ? Object.values(data.statusCounts).reduce((a, b) => a + b, 0) : 0;
  const reasonUnits = data?.reasons.reduce((s, r) => s + r.units, 0) ?? 0;

  return (
    <>
      <PageHeader title="Returns" description="The RMA queue: requested → received → inspected → refunded or rejected. Refunds put the goods back into stock." />

      {data && data.reasons.length > 0 ? (
        <div className={styles.returnsTop}>
          <ChartCard
            id="return-reasons"
            title="Why things come back (90 days)"
            summary={`${number(reasonUnits)} returned units. Most common: ${(REASON_LABEL[data.reasons[0]!.reason] ?? data.reasons[0]!.reason).toLowerCase()}.`}
            chart={
              <BarList
                format={(v) => `${number(v)}`}
                colour="var(--a-ink-muted)"
                rows={data.reasons.map((r) => ({ key: r.reason, label: REASON_LABEL[r.reason] ?? r.reason, value: r.units, share: reasonUnits ? r.units / reasonUnits : 0 }))}
              />
            }
            table={
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th scope="col">Reason</th>
                    <th scope="col" className={ui.num}>Units</th>
                  </tr>
                </thead>
                <tbody>
                  {data.reasons.map((r) => (
                    <tr key={r.reason}>
                      <td>{REASON_LABEL[r.reason] ?? r.reason}</td>
                      <td className={ui.num}>{number(r.units)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            }
          />
          <Card title="To do" id="returns-todo">
            <ul className={styles.todoList}>
              <li>
                <button type="button" className={styles.cellLink} onClick={() => update({ status: 'requested' })}>
                  <b className="tabular">{number(data.statusCounts.requested)}</b> waiting for the parcel
                </button>
              </li>
              <li>
                <button type="button" className={styles.cellLink} onClick={() => update({ status: 'received' })}>
                  <b className="tabular">{number(data.statusCounts.received)}</b> to inspect
                </button>
              </li>
              <li>
                <button type="button" className={styles.cellLink} onClick={() => update({ status: 'inspected' })}>
                  <b className="tabular">{number(data.statusCounts.inspected)}</b> to refund or reject
                </button>
              </li>
            </ul>
          </Card>
        </div>
      ) : null}

      <div className={styles.tabs} role="tablist" aria-label="Return status">
        <button type="button" role="tab" aria-selected={!status} onClick={() => update({ status: null })}>
          All <span className="tabular">{data ? number(totalAll) : ''}</span>
        </button>
        {RETURN_STEP_STATUSES.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={status === s} onClick={() => update({ status: s })}>
            {RETURN_LABEL[s]} <span className="tabular">{data ? number(data.statusCounts[s]) : ''}</span>
          </button>
        ))}
      </div>

      <Card>
        <div className={styles.filters}>
          <label className={ui.field}>
            <span className="visually-hidden">Search returns</span>
            <input className={ui.input} type="search" placeholder="RMA, order or name" value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>

        {query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : null}
        {!data && query.isPending ? <SkeletonRows /> : null}
        {data && data.items.length === 0 ? <EmptyState title="No returns here">Nothing waiting in this step.</EmptyState> : null}

        {data && data.items.length > 0 ? (
          <div className={cx(ui.tableWrap, query.isFetching && styles.refreshing)} aria-busy={query.isFetching}>
            <table className={ui.table}>
              <caption className="visually-hidden">Returns{status ? `, ${RETURN_LABEL[status].toLowerCase()}` : ''}</caption>
              <thead>
                <tr>
                  <th scope="col">Return</th>
                  <th scope="col">Started</th>
                  <th scope="col">Order</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Reasons</th>
                  <th scope="col" className={ui.num}>Units</th>
                  <th scope="col" className={ui.num}>Value</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.rmaNumber}>
                    <td>
                      <Link to={`/returns/${r.rmaNumber}`} className="mono">
                        {r.rmaNumber}
                      </Link>
                    </td>
                    <td className="tabular">{dateTime(r.createdAt)}</td>
                    <td>
                      <Link to={`/orders/${r.orderNumber}`} className="mono">
                        {r.orderNumber}
                      </Link>
                    </td>
                    <td>{r.customerName}</td>
                    <td>{r.reasons.map((x) => REASON_LABEL[x] ?? x).join(', ')}</td>
                    <td className={ui.num}>{r.units}</td>
                    <td className={ui.num}>{money(r.value)}</td>
                    <td>
                      <ReturnPill status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {data ? <Pagination page={data.page} pageCount={data.pageCount} total={data.total} label="returns" onPage={(p) => update({ page: String(p) })} /> : null}
      </Card>
    </>
  );
}

const STEPS: ReturnStatus[] = ['requested', 'received', 'inspected', 'refunded'];

export function ReturnPage() {
  const { rma = '' } = useParams();
  const client = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const query = useQuery({ queryKey: ['return', rma], queryFn: () => api<AdminReturnDetail>(`/admin/returns/${rma}`) });
  const ret = query.data;

  const change = useMutation({
    mutationFn: (to: Exclude<ReturnStatus, 'requested'>) => post<AdminReturnDetail>(`/admin/returns/${rma}/status`, { to, note: note.trim() || undefined }),
    onSuccess: (updated) => {
      client.setQueryData(['return', rma], updated);
      client.invalidateQueries({ queryKey: ['returns'] });
      client.invalidateQueries({ queryKey: ['order', updated.orderNumber] });
      client.invalidateQueries({ queryKey: ['orders'] });
      client.invalidateQueries({ queryKey: ['inventory'] });
      client.invalidateQueries({ queryKey: ['overview'] });
      setRejecting(false);
      setNote('');
    },
  });

  if (query.isError) {
    return (
      <>
        <BackLink to="/returns">Returns</BackLink>
        {query.error instanceof ApiError && query.error.status === 404 ? <PageHeader title="Return not found" description={`There is no return ${rma}.`} /> : <ErrorState error={query.error} onRetry={() => query.refetch()} />}
      </>
    );
  }
  if (!ret) return <SkeletonRows rows={8} height={56} />;

  const units = ret.items.reduce((s, i) => s + i.quantity, 0);
  const reached = STEPS.indexOf(ret.status === 'rejected' ? 'requested' : ret.status);
  const changeError = change.error instanceof ApiError && change.error.issues?.length ? change.error.issues[0]!.message : change.error?.message;

  return (
    <>
      <BackLink to="/returns">Returns</BackLink>
      <PageHeader
        title={ret.rmaNumber}
        description={
          <span className={styles.orderMeta}>
            <ReturnPill status={ret.status} />
            <span>Started {dateTime(ret.createdAt)}</span>
            <span>
              Order{' '}
              <Link to={`/orders/${ret.orderNumber}`} className="mono">
                {ret.orderNumber}
              </Link>
            </span>
          </span>
        }
        actions={ret.allowedTransitions.map((to) => (
          <Button
            key={to}
            variant={to === 'rejected' ? 'danger' : 'primary'}
            disabled={change.isPending}
            onClick={() => (to === 'rejected' ? setRejecting(true) : change.mutate(to))}
          >
            {change.isPending && change.variables === to ? 'Saving…' : to === 'refunded' ? `Refund ${money(ret.value)}` : ACTION[to]}
          </Button>
        ))}
      />

      {changeError && !rejecting ? (
        <p className={styles.formError} role="alert">
          {changeError}
        </p>
      ) : null}

      {rejecting ? (
        <div className={styles.confirm} role="alertdialog" aria-labelledby="reject-title" aria-describedby="reject-text">
          <h2 id="reject-title">Reject {ret.rmaNumber}?</h2>
          <p id="reject-text">The customer sees your reason on their order page. Nothing is refunded and the items are sent back to them.</p>
          <label className={ui.field}>
            <span>Reason, shown to the customer</span>
            <textarea
              className={ui.input}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. The shoes have been worn outdoors, so we can’t take them back."
              aria-invalid={changeError ? true : undefined}
              aria-describedby={changeError ? 'reject-error' : undefined}
              autoFocus
            />
            {changeError ? (
              <span id="reject-error" className={ui.fieldError}>
                {changeError}
              </span>
            ) : null}
          </label>
          <div className={styles.confirmActions}>
            <Button variant="danger" onClick={() => change.mutate('rejected')} disabled={change.isPending}>
              {change.isPending ? 'Rejecting…' : 'Reject return'}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setRejecting(false);
                change.reset();
              }}
            >
              Keep it
            </Button>
          </div>
        </div>
      ) : null}

      <div className={styles.detailGrid}>
        <div className={styles.detailMain}>
          <Card title="Progress" id="return-progress">
            {ret.status === 'rejected' ? (
              <div className={styles.rejected}>
                <ReturnPill status="rejected" />
                <p>{ret.note}</p>
              </div>
            ) : (
              <ol className={styles.thread} aria-label="Return progress">
                {STEPS.map((s, i) => (
                  <li key={s} className={cx(i < reached && styles.done, i === reached && styles.now, i > reached && styles.todo)} aria-current={i === reached ? 'step' : undefined}>
                    <span className={styles.node} aria-hidden="true" />
                    <b>{RETURN_LABEL[s]}</b>
                    <span className="tabular">{s === 'requested' ? dateTime(ret.createdAt) : i <= reached ? dateTime(ret.updatedAt) : '—'}</span>
                  </li>
                ))}
              </ol>
            )}
            {ret.allowedTransitions.length === 0 && ret.status !== 'refunded' && ret.status !== 'rejected' ? (
              <p className={ui.muted}>{ret.status === 'inspected' ? 'Support decides on the refund from here.' : 'The warehouse handles the next step.'}</p>
            ) : null}
          </Card>

          <Card title={`${units} ${units === 1 ? 'item' : 'items'} coming back`} id="return-items">
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">Reason</th>
                    <th scope="col" className={ui.num}>Qty</th>
                    <th scope="col" className={ui.num}>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {ret.items.map((i) => (
                    <tr key={`${i.name}-${i.colour}-${i.size}`}>
                      <td>
                        <span className={styles.customer}>
                          {i.name}
                          <span className={ui.muted}>
                            {i.colour} · {i.size}
                          </span>
                        </span>
                      </td>
                      <td>
                        <span className={styles.customer}>
                          {REASON_LABEL[i.reason] ?? i.reason}
                          {'comment' in i && i.comment ? <span className={ui.muted}>“{String(i.comment)}”</span> : null}
                        </span>
                      </td>
                      <td className={ui.num}>{i.quantity}</td>
                      <td className={ui.num}>{money(i.unitPrice * i.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={styles.totalsLine}>
              {ret.status === 'refunded' && ret.refund !== null ? (
                <>
                  Refunded <b className="tabular">{money(ret.refund)}</b> on {date(ret.updatedAt)}
                </>
              ) : (
                <>
                  Refund if accepted <b className="tabular">{money(ret.value)}</b> <span className={ui.muted}>· delivery costs aren’t refunded</span>
                </>
              )}
            </p>
          </Card>
        </div>

        <div className={styles.detailSide}>
          <Card title="Customer" id="return-customer">
            <p>
              {ret.customer.id ? <Link to={`/customers/${ret.customer.id}`}>{ret.customer.name}</Link> : `${ret.customer.name} (guest)`}
              <br />
              <span className={ui.muted}>{ret.customer.email}</span>
            </p>
          </Card>
          <Card title="Order" id="return-order">
            <p>
              <Link to={`/orders/${ret.orderNumber}`} className="mono">
                {ret.orderNumber}
              </Link>{' '}
              <StatusPill status={ret.orderStatus} />
            </p>
            {ret.deliveredAt ? <p className={ui.muted}>Delivered {date(ret.deliveredAt)}, returnable until {date(returnDeadline(new Date(ret.deliveredAt)).toISOString())}</p> : null}
          </Card>
          <Card title="History" id="return-audit">
            {ret.audit.length ? <AuditList entries={ret.audit} compact /> : <p className={ui.muted}>No staff changes yet.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
