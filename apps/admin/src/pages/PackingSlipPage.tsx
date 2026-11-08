import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import type { AdminOrderDetail } from '@fadenwerk/shared';
import { Button, ErrorState, SkeletonRows } from '@/components/ui';
import { api } from '@/lib/api';
import { date } from '@/lib/format';
import styles from './packing-slip.module.scss';

/** A print-ready packing slip: open it, print it, put it in the parcel. */
export function PackingSlipPage() {
  const { number = '' } = useParams();
  const query = useQuery({ queryKey: ['order', number], queryFn: () => api<AdminOrderDetail>(`/admin/orders/${number}`) });
  const order = query.data;
  if (query.isError) return <ErrorState error={query.error} />;
  if (!order) return <SkeletonRows />;
  const units = order.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <Button variant="primary" onClick={() => window.print()}>
          Print packing slip
        </Button>
      </div>
      <article className={styles.slip} aria-label={`Packing slip for ${order.number}`}>
        <header>
          <div>
            <p className={styles.brand}>Fadenwerk</p>
            <p>Warehouse Hamburg</p>
          </div>
          <div className={styles.number}>
            <p>Packing slip</p>
            <p className={styles.big}>{order.number}</p>
            <p>Ordered {date(order.placedAt)}</p>
          </div>
        </header>
        <section className={styles.to}>
          <h2>Ship to</h2>
          <address>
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
          <p className={styles.method}>{order.shippingMethod === 'express' ? 'EXPRESS: ship today' : 'Standard delivery'}</p>
        </section>
        <table>
          <thead>
            <tr>
              <th scope="col">Packed</th>
              <th scope="col">Item</th>
              <th scope="col">Colour</th>
              <th scope="col">Size</th>
              <th scope="col">Qty</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={`${i.productSlug}-${i.colour}-${i.size}`}>
                <td>
                  <span className={styles.box} aria-hidden="true" />
                </td>
                <td>{i.name}</td>
                <td>{i.colour}</td>
                <td>{i.size}</td>
                <td>{i.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <footer>
          <p>
            {units} {units === 1 ? 'item' : 'items'}. Free returns within 30 days of delivery: start a return in your account.
          </p>
          <p>Demo shop: no goods are shipped.</p>
        </footer>
      </article>
    </div>
  );
}
