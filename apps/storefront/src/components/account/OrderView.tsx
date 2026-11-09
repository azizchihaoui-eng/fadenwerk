import Link from 'next/link';
import { formatPrice, RETURN_REASON_LABELS, SHIPPING_METHOD_INFO, type OrderDetail, type ReturnReason } from '@fadenwerk/shared';
import { ProductVisual } from '@/components/product/ProductVisual';
import { cx } from '@/components/ui/Button';
import { ReturnIcon, TruckIcon } from '@/components/ui/icons';
import { OrderThread, STATUS_LABEL } from './OrderThread';
import { ReturnForm } from './ReturnForm';
import styles from './account.module.scss';
import returnStyles from './returns.module.scss';

const RETURN_STATUS_LABEL: Record<OrderDetail['returns'][number]['status'], string> = {
  requested: 'Registered, waiting for your parcel',
  received: 'Parcel received',
  inspected: 'Checked, refund on its way',
  refunded: 'Refunded',
  rejected: 'Not accepted',
};

const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const stamp = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function StatusPill({ status }: { status: OrderDetail['status'] }) {
  return <span className={cx(styles.pill, styles[`pill_${status}`])}>{STATUS_LABEL[status]}</span>;
}

/** One order: progress, tracking, items, totals. Used in the account and on the guest order page. */
export function OrderView({ order, token }: { order: OrderDetail; token?: string }) {
  const brand = order.payment.brand ? order.payment.brand[0]!.toUpperCase() + order.payment.brand.slice(1) : 'Card';
  const returnOpen = order.returnDeadline && new Date(order.returnDeadline) > new Date();
  const canReturn = order.items.some((i) => i.returnable > 0);

  return (
    <div className={styles.order}>
      <header className={styles.orderHead}>
        <div>
          <p className={cx('care-label', styles.orderNumber)}>{order.number}</p>
          <h1>{order.status === 'delivered' ? 'Delivered' : order.status === 'shipped' ? 'Your order is on its way' : `Order ${STATUS_LABEL[order.status].toLowerCase()}`}</h1>
          <p className={styles.muted}>Placed on {longDate(order.placedAt)}</p>
        </div>
        <StatusPill status={order.status} />
      </header>

      <section className={styles.card} aria-labelledby="progress-title">
        <h2 id="progress-title" className="visually-hidden">
          Progress
        </h2>
        <OrderThread order={order} />
        {order.shipment ? (
          <div className={styles.tracking}>
            <p>
              <TruckIcon size={18} /> {order.shipment.carrier} · tracking number <span className="tabular">{order.shipment.trackingNumber}</span>
            </p>
            {order.shipment.events.length > 0 ? (
              <ol className={styles.events}>
                {order.shipment.events.map((e) => (
                  <li key={`${e.occurredAt}-${e.description}`}>
                    <time dateTime={e.occurredAt} className="tabular">
                      {stamp(e.occurredAt)}
                    </time>
                    <span>
                      {e.description}
                      {e.location ? <span className={styles.muted}> · {e.location}</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        ) : null}
      </section>

      <div className={styles.orderGrid}>
        <section className={styles.card} aria-labelledby="items-title">
          <h2 id="items-title">Items</h2>
          <ul role="list" className={styles.items}>
            {order.items.map((item) => (
              <li key={`${item.productSlug}-${item.colour}-${item.size}`}>
                <Link href={`/p/${item.productSlug}`} className={styles.itemThumb} tabIndex={-1} aria-hidden="true">
                  <ProductVisual category={item.category} colour={item.colourHex} />
                </Link>
                <div>
                  <Link href={`/p/${item.productSlug}`} className={styles.itemName}>
                    {item.name}
                  </Link>
                  <p className={styles.muted}>
                    {item.colour} · {item.size} · Qty {item.quantity}
                  </p>
                </div>
                <p className="tabular">{formatPrice(item.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <dl className={styles.totals}>
            <div>
              <dt>Subtotal</dt>
              <dd className="tabular">{formatPrice(order.subtotal)}</dd>
            </div>
            <div>
              <dt>{SHIPPING_METHOD_INFO[order.shippingMethod].label}</dt>
              <dd className="tabular">{order.shipping === 0 ? 'Free' : formatPrice(order.shipping)}</dd>
            </div>
            <div className={styles.total}>
              <dt>Total</dt>
              <dd className="tabular">{formatPrice(order.total)}</dd>
            </div>
          </dl>
        </section>

        <div className={styles.side}>
          <section className={styles.card} aria-labelledby="delivery-title">
            <h2 id="delivery-title">Delivery address</h2>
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
              <br />
              Germany
            </address>
          </section>
          <section className={styles.card} aria-labelledby="payment-title">
            <h2 id="payment-title">Payment</h2>
            <p>{order.payment.method === 'invoice' ? 'Invoice, due within 14 days' : `${brand} ending in ${order.payment.last4}`}</p>
          </section>
          <section className={styles.card} aria-labelledby="returns-title">
            <h2 id="returns-title">Returns</h2>
            {canReturn ? (
              <p>
                <ReturnIcon size={18} /> Free returns until {longDate(order.returnDeadline!)}.
              </p>
            ) : order.status === 'delivered' && returnOpen ? (
              <p className={styles.muted}>Everything in this order is already on its way back to us.</p>
            ) : order.status === 'delivered' ? (
              <p className={styles.muted}>The 30-day return window for this order has closed.</p>
            ) : order.status === 'refunded' ? (
              <p className={styles.muted}>This order was returned and refunded.</p>
            ) : (
              <p className={styles.muted}>Free returns within 30 days of delivery.</p>
            )}
          </section>
        </div>
      </div>

      {canReturn || order.returns.length > 0 ? (
        <section className={styles.card} aria-labelledby="return-title">
          <h2 id="return-title">{order.returns.length > 0 ? 'Your returns' : 'Send something back'}</h2>
          {order.returns.length > 0 ? (
            <ul role="list" className={returnStyles.history}>
              {order.returns.map((r) => (
                <li key={r.rmaNumber} className={returnStyles.entry}>
                  <div className={returnStyles.entryHead}>
                    <span className="care-label">{r.rmaNumber}</span>
                    <span className={cx(returnStyles.status, returnStyles[`status_${r.status}`])}>{RETURN_STATUS_LABEL[r.status]}</span>
                  </div>
                  <p className={styles.muted}>
                    {r.items.map((i) => `${i.quantity}× ${i.name} (${i.size}) · ${RETURN_REASON_LABELS[i.reason as ReturnReason] ?? i.reason}`).join(', ')}
                  </p>
                  <p className={styles.muted}>
                    Registered {longDate(r.createdAt)}
                    {r.status === 'refunded' && r.refund !== null ? (
                      <>
                        {' '}
                        · <span className="tabular">{formatPrice(r.refund)}</span> refunded {longDate(r.updatedAt)}
                      </>
                    ) : null}
                  </p>
                  {r.status === 'rejected' && r.note ? <p>{r.note}</p> : null}
                </li>
              ))}
            </ul>
          ) : null}
          {/* Stays mounted after the last item is returned: the page refreshes right after a return is registered,
              and unmounting here would wipe the confirmation (RMA number, refund) the customer just got */}
          <ReturnForm orderNumber={order.number} items={order.items} token={token} />
        </section>
      ) : null}
    </div>
  );
}
