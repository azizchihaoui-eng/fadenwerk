import Link from 'next/link';
import { formatPrice, SHIPPING_METHOD_INFO, type OrderDetail } from '@fadenwerk/shared';
import { ProductVisual } from '@/components/product/ProductVisual';
import { cx } from '@/components/ui/Button';
import { ReturnIcon, TruckIcon } from '@/components/ui/icons';
import { OrderThread, STATUS_LABEL } from './OrderThread';
import styles from './account.module.scss';

const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const stamp = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function StatusPill({ status }: { status: OrderDetail['status'] }) {
  return <span className={cx(styles.pill, styles[`pill_${status}`])}>{STATUS_LABEL[status]}</span>;
}

/** One order: progress, tracking, items, totals. Used in the account and on the guest order page. */
export function OrderView({ order }: { order: OrderDetail }) {
  const brand = order.payment.brand ? order.payment.brand[0]!.toUpperCase() + order.payment.brand.slice(1) : 'Card';
  const returnOpen = order.returnDeadline && new Date(order.returnDeadline) > new Date();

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
            {order.status === 'delivered' && returnOpen ? (
              <p>
                <ReturnIcon size={18} /> Free returns until {longDate(order.returnDeadline!)}. Online returns open in the next release of
                this demo.
              </p>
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
    </div>
  );
}
