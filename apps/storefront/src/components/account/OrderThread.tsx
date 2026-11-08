import type { OrderDetail, OrderStatus } from '@fadenwerk/shared';
import { cx } from '@/components/ui/Button';
import styles from './account.module.scss';

const STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: 'paid', label: 'Paid' },
  { status: 'packed', label: 'Packed' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'delivered', label: 'Delivered' },
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  paid: 'Paid',
  packed: 'Packed',
  shipped: 'On its way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dateOnly = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * The thread from DESIGN.md: solid where the order has been, dashed where it is still going.
 * Same visual language as the checkout stepper.
 */
export function OrderThread({ order }: { order: OrderDetail }) {
  const reachedAt = new Map(order.history.map((h) => [h.status, h.at]));
  if (order.status === 'cancelled') {
    return (
      <p className={styles.threadNote}>
        This order was cancelled{reachedAt.get('cancelled') ? ` on ${dateOnly(reachedAt.get('cancelled')!)}` : ''}. Any payment has been
        refunded and nothing will be shipped.
      </p>
    );
  }
  const currentIndex = Math.max(...STEPS.map((s, i) => (reachedAt.has(s.status) ? i : -1)));

  return (
    <ol className={styles.thread} aria-label="Order progress">
      {STEPS.map((step, i) => {
        const at = reachedAt.get(step.status);
        const state = i < currentIndex ? 'done' : i === currentIndex ? 'now' : 'todo';
        let detail = at ? dateTime(at) : '';
        if (!at && step.status === 'delivered' && order.shipment) detail = `Expected ${dateOnly(order.shipment.expectedAt)}`;
        if (!at && step.status === 'shipped') detail = order.shippingMethod === 'express' ? 'Usually next working day' : 'Usually within 1 working day';
        return (
          <li key={step.status} className={cx(styles.step, styles[state])} aria-current={state === 'now' ? 'step' : undefined}>
            <span className={styles.node} aria-hidden="true" />
            <b>{step.label}</b>
            <span className="tabular">{detail}</span>
            <span className="visually-hidden">{state === 'todo' ? ' (not yet)' : state === 'now' ? ' (current step)' : ' (done)'}</span>
          </li>
        );
      })}
    </ol>
  );
}
