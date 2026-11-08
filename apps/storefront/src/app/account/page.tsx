import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { formatPrice, type OrderSummary } from '@fadenwerk/shared';
import { AddressBook, SignOutButton } from '@/components/account/AccountWidgets';
import { StatusPill } from '@/components/account/OrderView';
import { ProductVisual } from '@/components/product/ProductVisual';
import { ButtonLink, cx } from '@/components/ui/Button';
import { getMyAddresses, getMyOrders, getSessionUser, NotSignedInError } from '@/lib/api';
import styles from '@/components/account/account.module.scss';

const RECENT = 10;

function renderOrder(o: OrderSummary) {
  return (
    <li key={o.number}>
      <Link href={`/account/orders/${o.number}`} className={styles.orderRow}>
        <span className={styles.previews} aria-hidden="true">
          {o.preview.map((p, i) => (
            <span key={i}>
              <ProductVisual category={p.category} colour={p.colourHex} />
            </span>
          ))}
        </span>
        <span className={styles.orderRowText}>
          <span className={styles.orderRowNumber}>{o.number}</span>
          <span className={styles.muted}>
            {new Date(o.placedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} ·{' '}
            {o.itemCount} {o.itemCount === 1 ? 'item' : 'items'}
          </span>
        </span>
        <span className={styles.orderRowEnd}>
          <StatusPill status={o.status} />
          <span className="tabular">{formatPrice(o.total)}</span>
        </span>
      </Link>
    </li>
  );
}

export const metadata: Metadata = { title: 'Your account', robots: { index: false } };

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect('/account/login?next=/account');
  const [orders, addresses] = await Promise.all([getMyOrders(), getMyAddresses()]).catch((error) => {
    if (error instanceof NotSignedInError) redirect('/account/login?next=/account');
    throw error;
  });
  const firstName = user.name.split(' ')[0];

  return (
    <div className={cx('container', styles.page)}>
      <header className={styles.dashHead}>
        <div>
          <p className={styles.muted}>Your account</p>
          <h1 className={styles.title}>Hi, {firstName}</h1>
        </div>
        <SignOutButton />
      </header>

      <div className={styles.dash}>
        <section aria-labelledby="orders-title">
          <h2 id="orders-title">
            Orders <span className={styles.muted}>({orders?.length ?? 0})</span>
          </h2>
          {orders && orders.length > 0 ? (
            <>
              <ul role="list" className={styles.orderList}>
                {orders.slice(0, RECENT).map(renderOrder)}
              </ul>
              {orders.length > RECENT ? (
                <details className={styles.older}>
                  <summary>Show {orders.length - RECENT} older orders</summary>
                  <ul role="list" className={styles.orderList}>
                    {orders.slice(RECENT).map(renderOrder)}
                  </ul>
                </details>
              ) : null}
            </>
          ) : (
            <div className={styles.empty}>
              <p>No orders yet. When you order, you can follow every step here.</p>
              <ButtonLink href="/women/all?sort=newest" variant="secondary" size="small">
                Discover new in
              </ButtonLink>
            </div>
          )}
        </section>

        <aside>
          <section aria-labelledby="details-title">
            <h2 id="details-title">Your details</h2>
            <div className={styles.details}>
              <p>{user.name}</p>
              <p className={styles.muted}>{user.email}</p>
            </div>
          </section>
          <section aria-labelledby="addresses-title">
            <h2 id="addresses-title">Addresses</h2>
            <AddressBook addresses={addresses ?? []} />
          </section>
        </aside>
      </div>
    </div>
  );
}
