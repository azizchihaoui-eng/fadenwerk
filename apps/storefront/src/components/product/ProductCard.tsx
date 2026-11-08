import Link from 'next/link';
import type { ProductCard as Card } from '@fadenwerk/shared';
import { Price } from '@/components/ui/Price';
import { cx } from '@/components/ui/Button';
import { ProductVisual } from './ProductVisual';
import { WishlistButton } from './WishlistButton';
import styles from './product-card.module.scss';

interface ProductCardProps {
  product: Card;
  headingLevel?: 'h2' | 'h3';
}

/** Whole card is one link (stretched over the card); the heart is a separate button above it. */
export function ProductCard({ product, headingLevel: Heading = 'h3' }: ProductCardProps) {
  const [first, ...rest] = product.colours;
  const badge = product.stock.level === 'low' ? `${product.stock.left} left` : product.isNew ? 'New in' : null;

  return (
    <article className={styles.card}>
      <div className={styles.media}>
        {product.image ? (
          // Real photos arrive later; illustrations keep the same 3:4 frame.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image.url} alt="" loading="lazy" className={styles.visual} />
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
