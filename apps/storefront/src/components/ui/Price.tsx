import { formatPrice } from '@fadenwerk/shared';
import styles from './price.module.scss';
import { cx } from './Button';

interface PriceProps {
  price: number;
  compareAt?: number | null;
  discountPercent?: number | null;
  size?: 'default' | 'large';
  className?: string;
}

/** Sale prices: ink price, struck-through original, blue care-label discount. Never red (DESIGN.md §3.1). */
export function Price({ price, compareAt, discountPercent, size = 'default', className }: PriceProps) {
  const onSale = compareAt != null && compareAt > price;
  return (
    <p className={cx(styles.price, size === 'large' && styles.large, className)}>
      {onSale ? (
        <>
          <span className="visually-hidden">Sale price </span>
          <span>{formatPrice(price)}</span>
          <span className="visually-hidden">, was </span>
          <s className={styles.was}>{formatPrice(compareAt)}</s>
          {discountPercent ? (
            <span className={cx('care-label', styles.discount)} aria-hidden="true">
              −{discountPercent} %
            </span>
          ) : null}
        </>
      ) : (
        <span>{formatPrice(price)}</span>
      )}
    </p>
  );
}
