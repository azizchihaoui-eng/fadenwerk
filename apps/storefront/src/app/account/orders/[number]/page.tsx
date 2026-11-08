import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { OrderView } from '@/components/account/OrderView';
import { Breadcrumbs } from '@/components/listing/ProductListing';
import { cx } from '@/components/ui/Button';
import { getOrder, getSessionUser } from '@/lib/api';
import styles from '@/components/account/account.module.scss';

export const metadata: Metadata = { title: 'Order', robots: { index: false } };

export default async function AccountOrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  if (!(await getSessionUser())) redirect(`/account/login?next=/account/orders/${encodeURIComponent(number)}`);
  const order = await getOrder(number);
  if (!order) notFound();
  return (
    <div className={cx('container', styles.page)}>
      <Breadcrumbs crumbs={[{ label: 'Account', href: '/account' }, { label: order.number }]} />
      <OrderView order={order} />
    </div>
  );
}
