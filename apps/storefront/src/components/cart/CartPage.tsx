'use client';

import { Button, ButtonLink, cx } from '@/components/ui/Button';
import { BagIcon, ReturnIcon, TruckIcon } from '@/components/ui/icons';
import { CartLines, CartSummary, FreeShippingBar } from './CartLines';
import { useCart } from './CartProvider';
import styles from './cart-page.module.scss';

export function CartPage() {
  const { cart, ready } = useCart();
  const blocked = cart.lines.some((l) => l.problem !== null);

  return (
    <div className={cx('container', styles.page)}>
      <h1>
        Your bag {ready && cart.itemCount > 0 ? <span className="tabular">({cart.itemCount})</span> : null}
      </h1>

      {!ready ? (
        <p className={styles.loading} aria-live="polite">
          Loading your bag…
        </p>
      ) : cart.lines.length === 0 ? (
        <div className={styles.empty}>
          <BagIcon size={36} />
          <p>Your bag is empty. Anything you add stays here for 30 days.</p>
          <div className={styles.emptyLinks}>
            <ButtonLink href="/women">Shop women</ButtonLink>
            <ButtonLink href="/men" variant="secondary">
              Shop men
            </ButtonLink>
          </div>
        </div>
      ) : (
        <div className={styles.layout}>
          <section aria-label="Items in your bag">
            <FreeShippingBar />
            <CartLines />
          </section>
          <aside className={styles.summary} aria-labelledby="summary-title">
            <h2 id="summary-title">Order summary</h2>
            <CartSummary />
            {blocked ? (
              <>
                <Button full disabled aria-describedby="checkout-note">
                  Go to checkout
                </Button>
                <p id="checkout-note" className={styles.note}>
                  Please fix the items marked above first.
                </p>
              </>
            ) : (
              <ButtonLink href="/checkout" full>
                Go to checkout
              </ButtonLink>
            )}
            <ul className={styles.perks}>
              <li>
                <TruckIcon size={18} /> Delivery in 2–4 working days
              </li>
              <li>
                <ReturnIcon size={18} /> Free returns within 30 days
              </li>
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
