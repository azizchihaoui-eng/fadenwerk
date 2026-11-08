'use client';

import { ProductCard } from '@/components/product/ProductCard';
import { ButtonLink, cx } from '@/components/ui/Button';
import { HeartIcon } from '@/components/ui/icons';
import { useWishlist } from './WishlistProvider';
import styles from '@/components/cart/cart-page.module.scss';
import grid from '@/components/home/home.module.scss';

export function WishlistPage() {
  const { items, ready } = useWishlist();
  return (
    <div className={cx('container', styles.page)}>
      <h1>
        Wishlist {ready && items.length > 0 ? <span className="tabular">({items.length})</span> : null}
      </h1>
      {!ready ? null : items.length === 0 ? (
        <div className={styles.empty}>
          <HeartIcon size={36} />
          <p>Tap the heart on any product to save it here. Your wishlist is kept on this device.</p>
          <ButtonLink href="/women/all?sort=newest">Discover new in</ButtonLink>
        </div>
      ) : (
        <ul role="list" className={grid.grid}>
          {items.map((p) => (
            <li key={p.slug}>
              <ProductCard product={p} headingLevel="h2" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
