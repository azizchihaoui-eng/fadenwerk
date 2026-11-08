import type { Metadata } from 'next';
import { ButtonLink, cx } from '@/components/ui/Button';
import styles from '@/components/content/content.module.scss';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default function AccountPage() {
  return (
    <div className={cx('container', styles.narrow)}>
      <h1 className={styles.title}>Your account</h1>
      <p>
        Accounts arrive with the next release: sign up, order history, tracking and returns. Until then, your bag and wishlist are
        saved on this device.
      </p>
      <div className={styles.actions}>
        <ButtonLink href="/cart">Go to your bag</ButtonLink>
        <ButtonLink href="/wishlist" variant="secondary">
          Open wishlist
        </ButtonLink>
      </div>
    </div>
  );
}
