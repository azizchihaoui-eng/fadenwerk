'use client';

import { useEffect, useRef } from 'react';
import { ButtonLink, cx, iconButtonClass } from '@/components/ui/Button';
import { BagIcon, CloseIcon } from '@/components/ui/icons';
import { CartLines, CartSummary, FreeShippingBar } from './CartLines';
import { useCart } from './CartProvider';
import styles from './cart.module.scss';

/** Slide-in bag. A native modal <dialog>: focus is trapped, Esc closes, the page behind is inert. */
export function CartDrawer() {
  const { cart, isOpen, close } = useCart();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      className={styles.drawer}
      aria-labelledby="cart-drawer-title"
      onClose={close}
      onClick={(e) => {
        // A click on the backdrop lands on the dialog element itself
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={styles.drawerInner}>
        <header className={styles.drawerHead}>
          <h2 id="cart-drawer-title">
            Your bag <span className="tabular">({cart.itemCount})</span>
          </h2>
          <button type="button" className={iconButtonClass} onClick={close} aria-label="Close bag">
            <CloseIcon />
          </button>
        </header>

        {cart.lines.length === 0 ? (
          <div className={styles.empty}>
            <BagIcon size={32} />
            <p>Your bag is empty.</p>
            <ButtonLink href="/women/all?sort=newest" variant="secondary" onClick={close}>
              Discover new in
            </ButtonLink>
          </div>
        ) : (
          <>
            <div className={styles.drawerScroll}>
              <FreeShippingBar />
              <CartLines compact onNavigate={close} />
            </div>
            <footer className={styles.drawerFoot}>
              <CartSummary />
              <ButtonLink href="/checkout" full onClick={close}>
                Check out
              </ButtonLink>
              <ButtonLink href="/cart" full variant="secondary" onClick={close}>
                View bag
              </ButtonLink>
              <p className={cx(styles.note)}>Free returns within 30 days.</p>
            </footer>
          </>
        )}
      </div>
    </dialog>
  );
}
