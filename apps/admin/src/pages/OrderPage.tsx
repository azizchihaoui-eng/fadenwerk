import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Printer } from 'lucide-react';
import { SHIPPING_METHOD_INFO, type AdminOrderDetail, type OrderStatus } from '@fadenwerk/shared';
import { BackLink, Button, Card, ChannelTag, cx, ErrorState, LatePill, PageHeader, SkeletonRows, StatusPill } from '@/components/ui';
import { api, ApiError, post } from '@/lib/api';
import { ACTION_LABEL, date, dateTime, money, STATUS_LABEL } from '@/lib/format';
import ui from '@/components/ui.module.scss';
import styles from './pages.module.scss';
import { AuditList } from './AuditPage';

const STEPS: OrderStatus[] = ['paid', 'packed', 'shipped', 'delivered'];

/** Status history as the thread: solid where the order has been, dashed ahead. */
function Thread({ order }: { order: AdminOrderDetail }) {
  const at = new Map(order.history.map((h) => [h.status, h.at]));
  if (order.status === 'cancelled' || order.status === 'refunded') {
    return (
      <ol className={styles.history}>
        {order.history.map((h) => (
          <li key={h.status + h.at}>
            <StatusPill status={h.status} /> <span className={ui.muted}>{dateTime(h.at)}</span>
          </li>
        ))}
      </ol>
    );
  }
  const current = Math.max(...STEPS.map((s, i) => (at.has(s) ? i : -1)));
  return (
    <ol className={styles.thread} aria-label="Order progress">
      {STEPS.map((s, i) => (
        <li key={s} className={cx(i < current && styles.done, i === current && styles.now, i > current && styles.todo)} aria-current={i === current ? 'step' : undefined}>
          <span className={styles.node} aria-hidden="true" />
          <b>{STATUS_LABEL[s]}</b>
          <span className="tabular">{at.get(s) ? dateTime(at.get(s)!) : s === 'delivered' && order.shipment ? `Expected ${date(order.shipment.expectedAt)}` : '—'}</span>
        </li>
      ))}
    </ol>
  );
}

export function OrderPage() {
  const { number = '' } = useParams();
  const client = useQueryClient();
  const [confirming, setConfirming] = useState<OrderStatus | null>(null);
  const [note, setNote] = useState('');
  const query = useQuery({ queryKey: ['order', number], queryFn: () => api<AdminOrderDetail>(`/admin/orders/${number}`) });
  const order = query.data;

  const change = useMutation({
    mutationFn: (to: OrderStatus) => post<AdminOrderDetail>(`/admin/orders/${number}/status`, { to, note: note.trim() || undefined }),
    onSuccess: (updated) => {
      client.setQueryData(['order', number], updated);
      client.invalidateQueries({ queryKey: ['orders'] });
      client.invalidateQueries({ queryKey: ['overview'] });
      client.invalidateQueries({ queryKey: ['inventory'] });
      setConfirming(null);
      setNote('');
    },
  });

  if (query.isError) {
    return (
      <>
        <BackLink to="/orders">Orders</BackLink>
        {query.error instanceof ApiError && query.error.status === 404 ? (
          <PageHeader title="Order not found" description={`There is no order ${number}.`} />
        ) : (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        )}
      </>
    );
  }
  if (!order) return <SkeletonRows rows={10} height={56} />;

  const units = order.items.reduce((s, i) => s + i.quantity, 0);
  const late = order.shipment && !order.shipment.deliveredAt && new Date(order.shipment.expectedAt) < new Date();

  return (
    <>
      <BackLink to="/orders">Orders</BackLink>
      <PageHeader
        title={order.number}
        description={
          <span className={styles.orderMeta}>
            <StatusPill status={order.status} />
            {late ? <LatePill /> : null}
            <span>Placed {dateTime(order.placedAt)}</span>
            <ChannelTag channel={order.channel} />
          </span>
        }
        actions={
          <>
            <Link to={`/orders/${order.number}/packing-slip`} target="_blank" className={cx(ui.button, ui.secondary)}>
              <Printer size={16} aria-hidden="true" /> Packing slip
            </Link>
            {order.allowedTransitions.map((to) => (
              <Button
                key={to}
                variant={to === 'cancelled' ? 'danger' : 'primary'}
                disabled={change.isPending}
                onClick={() => (to === 'cancelled' ? setConfirming(to) : change.mutate(to))}
              >
                {change.isPending && change.variables === to ? 'Saving…' : ACTION_LABEL[to]}
              </Button>
            ))}
          </>
        }
      />

      {change.error ? (
        <p className={styles.formError} role="alert">
          {change.error.message}
        </p>
      ) : null}

      {confirming === 'cancelled' ? (
        <div className={styles.confirm} role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-text">
          <h2 id="confirm-title">Cancel {order.number}?</h2>
          <p id="confirm-text">
            The {units} reserved {units === 1 ? 'unit goes' : 'units go'} back into stock and {money(order.total)} is refunded to the customer. This can’t be undone.
          </p>
          <label className={ui.field}>
            <span>Reason (for the audit log)</span>
            <input className={ui.input} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer asked by phone" autoFocus />
          </label>
          <div className={styles.confirmActions}>
            <Button variant="danger" onClick={() => change.mutate('cancelled')} disabled={change.isPending}>
              {change.isPending ? 'Cancelling…' : 'Yes, cancel order'}
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(null)}>
              Keep order
            </Button>
          </div>
        </div>
      ) : null}

      <div className={styles.detailGrid}>
        <div className={styles.detailMain}>
          <Card title="Progress" id="progress">
            <Thread order={order} />
            {order.shipment ? (
              <div className={styles.shipment}>
                <p>
                  {order.shipment.carrier} · <span className="mono">{order.shipment.trackingNumber}</span> · {SHIPPING_METHOD_INFO[order.shippingMethod].label}
                </p>
                <ol>
                  {order.shipment.events.map((e) => (
                    <li key={e.occurredAt + e.description}>
                      <span className={cx(ui.muted, 'tabular')}>{dateTime(e.occurredAt)}</span>
                      <span>
                        {e.description}
                        {e.location ? <span className={ui.muted}> · {e.location}</span> : null}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </Card>

          <Card title={`Items (${units})`} id="items">
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Colour</th>
                    <th scope="col">Size</th>
                    <th scope="col" className={ui.num}>Qty</th>
                    <th scope="col" className={ui.num}>Price</th>
                    <th scope="col" className={ui.num}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((i) => (
                    <tr key={`${i.productSlug}-${i.colour}-${i.size}`}>
                      <td>{i.name}</td>
                      <td>{i.colour}</td>
                      <td>{i.size}</td>
                      <td className={ui.num}>{i.quantity}</td>
                      <td className={ui.num}>{money(i.unitPrice)}</td>
                      <td className={ui.num}>{money(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className={styles.totals}>
              <div>
                <dt>Subtotal</dt>
                <dd className="tabular">{money(order.subtotal)}</dd>
              </div>
              <div>
                <dt>{SHIPPING_METHOD_INFO[order.shippingMethod].label}</dt>
                <dd className="tabular">{order.shipping ? money(order.shipping) : 'Free'}</dd>
              </div>
              <div className={styles.grand}>
                <dt>Total</dt>
                <dd className="tabular">{money(order.total)}</dd>
              </div>
            </dl>
          </Card>
        </div>

        <div className={styles.detailSide}>
          <Card title="Customer" id="customer">
            <p>
              {order.customer.id ? <Link to={`/customers/${order.customer.id}`}>{order.customer.name}</Link> : order.customer.name}
              <br />
              <span className={ui.muted}>{order.customer.email}</span>
            </p>
            <p className={ui.muted}>
              {order.customer.id ? 'Customer account' : 'Guest checkout'} · {order.customer.orderCount} {order.customer.orderCount === 1 ? 'order' : 'orders'} with this e-mail
            </p>
          </Card>
          <Card title="Delivery address" id="address">
            <address className={styles.address}>
              {order.shippingAddress.name}
              <br />
              {order.shippingAddress.line1}
              {order.shippingAddress.line2 ? (
                <>
                  <br />
                  {order.shippingAddress.line2}
                </>
              ) : null}
              <br />
              {order.shippingAddress.postalCode} {order.shippingAddress.city}
            </address>
          </Card>
          <Card title="Payment" id="payment">
            <p>
              {order.payment.method === 'invoice' ? 'Invoice, due 14 days after delivery' : `${order.payment.brand ? order.payment.brand[0]!.toUpperCase() + order.payment.brand.slice(1) : 'Card'} ending in ${order.payment.last4}`}
              {order.status === 'cancelled' ? <span className={ui.muted}> · refunded</span> : null}
            </p>
          </Card>
          <Card title="Activity" id="activity">
            {order.audit.length ? <AuditList entries={order.audit} compact /> : <p className={ui.muted}>No staff changes yet.</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
