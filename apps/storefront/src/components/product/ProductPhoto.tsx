import type { ProductImage } from '@fadenwerk/shared';
import { cx } from '@/components/ui/Button';
import { photoSrcSet, photoUrl } from '@/lib/photos';
import styles from './product-photo.module.scss';

interface ProductPhotoProps {
  image: ProductImage;
  /** Layout width hint for srcset, e.g. "(min-width: 1024px) 25vw, 50vw". */
  sizes: string;
  /** Empty when the photo sits next to the product name (decorative there). */
  alt?: string;
  /** Above-the-fold photos load immediately; everything else lazily. */
  eager?: boolean;
  /** Close-up framing of the same photo, used as a second gallery view. */
  zoom?: boolean;
  className?: string;
}

/**
 * A product photo in the 3:4 frame. Width and height are set, so the space is reserved before
 * it loads (no layout shift). White backgrounds blend into the chalk tile.
 */
export function ProductPhoto({ image, sizes, alt = '', eager = false, zoom = false, className }: ProductPhotoProps) {
  return (
    // Plain <img>: Unsplash's CDN already resizes and serves AVIF/WebP, so next/image would only add a hop.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photoUrl(image.url, 640)}
      srcSet={photoSrcSet(image.url)}
      sizes={sizes}
      alt={alt}
      width={960}
      height={1280}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      className={cx(styles.photo, zoom && styles.zoom, className)}
    />
  );
}

/** "Photo: Name on Unsplash" (the format Unsplash asks for), or "on Pixabay" for Pixabay photos. */
export function PhotoCredit({ image, className }: { image: ProductImage; className?: string }) {
  if (!image.credit) return null;
  if (image.credit.page.includes('pixabay.com')) {
    return (
      <p className={cx(styles.credit, className)}>
        Photo: <a href={image.credit.url} rel="noopener" target="_blank">{image.credit.name}</a> on{' '}
        <a href={image.credit.page} rel="noopener" target="_blank">
          Pixabay
        </a>
      </p>
    );
  }
  return (
    <p className={cx(styles.credit, className)}>
      Photo: <a href={image.credit.url} rel="noopener" target="_blank">{image.credit.name}</a> on{' '}
      <a href={image.credit.page || 'https://unsplash.com/?utm_source=fadenwerk&utm_medium=referral'} rel="noopener" target="_blank">
        Unsplash
      </a>
    </p>
  );
}
