import Link from 'next/link';
import type { ProductCard as Card } from '@fadenwerk/shared';
import { Price } from '@/components/ui/Price';
import { cx } from '@/components/ui/Button';
import { ProductPhoto } from './ProductPhoto';
import { ProductVisual } from './ProductVisual';
import { WishlistButton } from './WishlistButton';
import styles from './product-card.module.scss';

interface ProductCardProps {
  product: Card;
  headingLevel?: 'h2' | 'h3';
  /** How wide the card is shown, for picking the photo size. Defaults to a 4/3/2-column grid. */
  sizes?: string;
}

/** Whole card is one link (stretched over the card); the heart is a separate button above it. */
export function ProductCard({ product, headingLevel: Heading = 'h3', sizes = '(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw' }: ProductCardProps) {
  const [first, ...rest] = product.colours;
  const badge = product.stock.level === 'low' ? `${product.stock.left} left` : product.isNew ? 'New in' : null;

  return (
    <article className={styles.card}>
      <div className={styles.media}>
        {product.image ? (
          <ProductPhoto image={product.image} sizes={sizes} className={styles.visual} />
        ) : (
          <ProductVisual category={product.category} colour={first?.hex} className={styles.visual} />
        )}
        {badge ? (
          <span className={cx('care-label', styles.badge, product.stock.level === 'low' && styles.low)}>{badge}</span>
        ) : null}
        <WishlistButton product={product} className={styles.heart} />
      </div>
      <div className={styles.body}>
        <Heading className={styles.name}>
          <Link href={`/p/${product.slug}`} className={styles.link}>
            {product.name}
          </Link>
        </Heading>
        <Price price={product.price} compareAt={product.compareAt} discountPercent={product.discountPercent} />
        {product.colours.length > 1 ? (
          <p className={styles.colours}>
            <span className="visually-hidden">{product.colours.length} colours: </span>
            {[first, ...rest].slice(0, 4).map((c) => (
              <span key={c!.slug} className={styles.dot} style={{ background: c!.hex }} title={c!.name} aria-hidden="true" />
            ))}
            <span className="visually-hidden">{product.colours.map((c) => c.name).join(', ')}</span>
            {product.colours.length > 4 ? <span aria-hidden="true">+{product.colours.length - 4}</span> : null}
          </p>
        ) : null}
      </div>
    </article>
  );
}
