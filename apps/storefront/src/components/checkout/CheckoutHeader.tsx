import Link from 'next/link';
import { ChevronLeftIcon } from '@/components/ui/icons';
import styles from './checkout.module.scss';

/** Distraction-free header for checkout: wordmark, reassurance, a way back. No navigation, no search. */
export function CheckoutHeader() {
  return (
    <header className={styles.header}>
      <div className={`container ${styles.headerInner}`}>
        <Link href="/cart" className={styles.secure}>
          <ChevronLeftIcon size={18} /> Back to bag
        </Link>
        <Link href="/" aria-label="Fadenwerk, home" className={styles.wordmark}>
          Fadenwerk
        </Link>
        <span className={styles.secure}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          Secure checkout
        </span>
      </div>
    </header>
  );
}
