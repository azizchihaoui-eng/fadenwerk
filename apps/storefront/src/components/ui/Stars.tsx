import styles from './stars.module.scss';

/** Star rating with a text equivalent for screen readers. */
export function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  const pct = Math.max(0, Math.min(100, (rating / 5) * 100));
  return (
    <span className={styles.stars} role="img" aria-label={`${rating.toFixed(1)} out of 5 stars`} style={{ ['--size' as string]: `${size}px` }}>
      <span className={styles.empty} aria-hidden="true">★★★★★</span>
      <span className={styles.full} aria-hidden="true" style={{ width: `${pct}%` }}>
        ★★★★★
      </span>
    </span>
  );
}
