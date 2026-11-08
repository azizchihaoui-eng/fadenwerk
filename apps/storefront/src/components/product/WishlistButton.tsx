'use client';

import type { ProductCard } from '@fadenwerk/shared';
import { cx, iconButtonClass } from '@/components/ui/Button';
import { HeartIcon } from '@/components/ui/icons';
import { useWishlist } from '@/components/wishlist/WishlistProvider';
import styles from './wishlist-button.module.scss';

export function WishlistButton({ product, className, size = 20 }: { product: ProductCard; className?: string; size?: number }) {
  const { has, toggle, ready } = useWishlist();
  const saved = ready && has(product.slug);
  return (
    <button
      type="button"
      className={cx(iconButtonClass, styles.button, saved && styles.saved, className)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
      onClick={() => toggle(product)}
    >
      <HeartIcon size={size} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}
