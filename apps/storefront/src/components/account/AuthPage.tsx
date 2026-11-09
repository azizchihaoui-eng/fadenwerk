import Link from 'next/link';
import type { ReactNode } from 'react';
import { cx } from '@/components/ui/Button';
import { CheckIcon } from '@/components/ui/icons';
import styles from './account.module.scss';

/** Shared frame for sign-in and sign-up: form on the left, why-an-account on the right. */
export function AuthPage({ title, children, switchText, switchHref, switchLabel }: {
  title: string;
  children: ReactNode;
  switchText: string;
  switchHref: string;
  switchLabel: string;
}) {
  return (
    <div className={cx('container', styles.auth)}>
      <div className={styles.authMain}>
        <h1 className={styles.title}>{title}</h1>
        {children}
        <p className={styles.switch}>
          {switchText} <Link href={switchHref}>{switchLabel}</Link>
        </p>
      </div>
      <aside className={styles.authAside} aria-label="Why create an account">
        <h2>With an account you can</h2>
        <ul>
          <li>
            <CheckIcon size={18} /> Follow every order with live tracking
          </li>
          <li>
            <CheckIcon size={18} /> Keep your bag and wishlist on every device
          </li>
          <li>
            <CheckIcon size={18} /> Check out faster with saved addresses
          </li>
          <li>
            <CheckIcon size={18} /> Start returns online
          </li>
        </ul>
        {/* Public deployments use their own passwords, so they hide the local demo hint */}
        {process.env.NEXT_PUBLIC_DEMO_LOGINS !== 'false' ? (
          <p className={styles.demoHint}>
            Demo account: <code>demo@fadenwerk.example</code> / <code>fadenwerk-demo</code>. It has six months of invented order history.
          </p>
        ) : null}
      </aside>
    </div>
  );
}
