import { ButtonLink, cx } from '@/components/ui/Button';
import styles from '@/components/content/content.module.scss';

export default function NotFound() {
  return (
    <div className={cx('container', styles.narrow)}>
      <span className="care-label">Error 404</span>
      <h1 className={styles.title}>This page has unravelled</h1>
      <p>The page you’re looking for doesn’t exist or has moved. The product may also have sold out for good.</p>
      <div className={styles.actions}>
        <ButtonLink href="/">Back to the shop</ButtonLink>
        <ButtonLink href="/search" variant="secondary">
          Search
        </ButtonLink>
      </div>
    </div>
  );
}
