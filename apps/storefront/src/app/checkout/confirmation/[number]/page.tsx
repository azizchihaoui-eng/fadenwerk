import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { formatPrice } from '@fadenwerk/shared';
import { OrderView } from '@/components/account/OrderView';
import { ButtonLink } from '@/components/ui/Button';
import { getOrder, getSessionUser } from '@/lib/api';
import styles from '@/components/checkout/checkout.module.scss';

export const metadata: Metadata = { title: 'Thank you for your order', robots: { index: false, follow: false } };

export default async function ConfirmationPage({ params, searchParams }: {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ number }, { token }] = await Promise.all([params, searchParams]);
  const [order, user] = await Promise.all([getOrder(number, token), getSessionUser()]);
  if (!order) notFound();
  const firstName = order.shippingAddress.name.split(' ')[0];
  const privateLink = `/orders/${order.number}?token=${encodeURIComponent(token ?? '')}`;

  return (
    <div className="container">
      <section className={styles.confirm} aria-labelledby="thanks">
        <span className="care-label">{order.number}</span>
        <h1 id="thanks">Thank you, {firstName}</h1>
        <p>
          Your order of <b className="tabular">{formatPrice(order.total)}</b> is confirmed and we’re packing it. In a real shop the confirmation
          would now be on its way to <b>{order.email}</b>. This demo doesn’t send e-mails.
        </p>
        <div className={styles.confirmActions}>
          {user ? (
            <ButtonLink href={`/account/orders/${order.number}`}>Follow your order</ButtonLink>
          ) : (
            <>
              <ButtonLink href={privateLink}>Follow your order</ButtonLink>
              <ButtonLink href={`/account/register?next=${encodeURIComponent('/account')}`} variant="secondary">
                Create an account
              </ButtonLink>
            </>
          )}
          <ButtonLink href="/" variant="secondary">
            Continue shopping
          </ButtonLink>
        </div>
        {!user ? <p className={styles.muted}>Bookmark the order page: its link is private to you.</p> : null}
      </section>
      <OrderView order={order} />
    </div>
  );
}
