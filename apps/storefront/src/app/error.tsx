'use client';

import { useEffect } from 'react';
import { Button, ButtonLink, cx } from '@/components/ui/Button';
import styles from '@/components/content/content.module.scss';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className={cx('container', styles.narrow)}>
      <span className="care-label">Something went wrong</span>
      <h1 className={styles.title}>We dropped a stitch</h1>
      <p>This page couldn’t load. It’s usually temporary, so please try again. If the shop’s API isn’t running locally, start it with <code>npm run dev:api</code>.</p>
      <div className={styles.actions}>
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/" variant="secondary">
          Back to the shop
        </ButtonLink>
      </div>
    </div>
  );
}
