import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { OrderView } from '@/components/account/OrderView';
import { cx } from '@/components/ui/Button';
import { getOrder } from '@/lib/api';
import styles from '@/components/account/account.module.scss';

export const metadata: Metadata = { title: 'Your order', robots: { index: false, follow: false } };

/** Guest order page, opened with the private link from the confirmation (?token=…). */
export default async function GuestOrderPage({ params, searchParams }: {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ number }, { token }] = await Promise.all([params, searchParams]);
  const order = await getOrder(number, token);
  if (!order) notFound();
  return (
    <div className={cx('container', styles.page)}>
      <OrderView order={order} token={token} />
    </div>
  );
}
