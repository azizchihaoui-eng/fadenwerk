import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ProductDetail } from '@fadenwerk/shared';
import { DepartmentHint } from '@/components/layout/DepartmentHint';
import { Breadcrumbs } from '@/components/listing/ProductListing';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductView } from '@/components/pdp/ProductView';
import { Stars } from '@/components/ui/Stars';
import { CardIcon, ReturnIcon, TruckIcon } from '@/components/ui/icons';
import { PAYMENT_METHODS_TEXT } from '@/lib/site';
import { cx } from '@/components/ui/Button';
import { getProduct } from '@/lib/api';
import { listingPath } from '@/lib/listing';
import { photoUrl } from '@/lib/photos';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import styles from '@/components/pdp/pdp.module.scss';

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ colour?: string }>;
}

const departmentFor = (p: ProductDetail) => (p.department === 'men' ? 'men' : 'women');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: 'Product not found' };
  const description = `${product.name} from the ${product.line.name} line. ${product.material}. Free delivery from €60, free 30-day returns.`;
  return {
    title: product.name,
    description,
    alternates: { canonical: `/p/${product.slug}` },
    openGraph: { title: product.name, description, type: 'website', images: [{ url: `/p/${product.slug}/visual`, width: 600, height: 800 }] },
  };
}

/** schema.org Product for search engines (and ShopCheck). */
function productJsonLd(product: ProductDetail) {
  const sizes = product.colours.flatMap((c) => c.sizes);
  const inStock = sizes.some((s) => s.stock.level !== 'out');
  const url = `${SITE_URL}/p/${product.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    sku: sizes[0]?.sku,
    url,
    image: product.colours.flatMap((c) => c.images).length
      ? product.colours.flatMap((c) => c.images).slice(0, 4).map((img) => photoUrl(img.url, 1280))
      : [`${SITE_URL}/p/${product.slug}/visual`],
    brand: { '@type': 'Brand', name: SITE_NAME },
    material: product.material,
    color: product.colours.map((c) => c.name).join(', '),
    category: product.category.parent ? `${product.category.parent.name} > ${product.category.name}` : product.category.name,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'EUR',
      price: (product.price / 100).toFixed(2),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'DE',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 30,
        returnFees: 'https://schema.org/FreeReturn',
      },
    },
    ...(product.rating
      ? {
          aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating.average, reviewCount: product.rating.count },
          review: product.reviews.slice(0, 3).map((r) => ({
            '@type': 'Review',
            name: r.title,
            reviewBody: r.body,
            author: { '@type': 'Person', name: r.author },
            datePublished: r.createdAt.slice(0, 10),
            reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5 },
          })),
        }
      : {}),
  };
}

function Details({ product }: { product: ProductDetail }) {
  return (
    <div className={styles.details}>
      <details open>
        <summary>Description</summary>
        <p>{product.description}</p>
      </details>
      <details>
        <summary>Details &amp; care</summary>
        <dl className={styles.facts}>
          <div>
            <dt>Material</dt>
            <dd>{product.material}</dd>
          </div>
          <div>
            <dt>Made in</dt>
            <dd>{product.origin}</dd>
          </div>
          <div>
            <dt>Line</dt>
            <dd>{product.line.name}</dd>
          </div>
        </dl>
        <ul className={styles.careList}>
          {product.care.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </details>
      <details>
        <summary>Delivery, returns &amp; payment</summary>
        <ul className={styles.service}>
          <li>
            <TruckIcon size={18} /> Delivery in 2–4 working days. Free from €60, otherwise €4.95.
          </li>
          <li>
            <ReturnIcon size={18} /> Free returns within 30 days of delivery. Start a return from your order page.
          </li>
          <li>
            <CardIcon size={18} /> {PAYMENT_METHODS_TEXT}
          </li>
        </ul>
      </details>
    </div>
  );
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const product = await getProduct(slug);
  if (!product) notFound();
  const dept = departmentFor(product);
  const group = product.category.parent;

  const crumbs = [
    { label: 'Home', href: '/' },
    { label: dept === 'men' ? 'Men' : 'Women', href: `/${dept}` },
    ...(group ? [{ label: group.name, href: listingPath(dept, group.slug) }] : []),
    { label: product.category.name, href: listingPath(dept, product.category.slug) },
    { label: product.name },
  ];

  return (
    <div className={cx('container', styles.page)}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product)).replace(/</g, '\\u003c') }} />
      {product.department !== 'unisex' ? <DepartmentHint department={dept} /> : null}
      <Breadcrumbs crumbs={crumbs} />

      <ProductView product={product} initialColour={sp.colour} details={<Details product={product} />} />

      {product.completeTheLook.length > 0 ? (
        <section className={styles.section} aria-labelledby="complete-the-look">
          <h2 id="complete-the-look">Complete the look</h2>
          <ul role="list" className={styles.lookGrid}>
            {product.completeTheLook.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={styles.section} aria-labelledby="reviews">
        <h2 id="reviews">Reviews</h2>
        {product.rating ? (
          <div className={styles.reviews}>
            <div className={styles.ratingSummary}>
              <p className={cx(styles.ratingNumber, 'tabular')}>{product.rating.average.toFixed(1)}</p>
              <Stars rating={product.rating.average} size={20} />
              <p className={styles.muted}>
                Based on {product.rating.count} {product.rating.count === 1 ? 'review' : 'reviews'}
              </p>
            </div>
            <ul role="list" className={styles.reviewList}>
              {product.reviews.map((r) => (
                <li key={r.id}>
                  <article className={styles.review}>
                    <Stars rating={r.rating} size={14} />
                    <h3>{r.title}</h3>
                    <p>{r.body}</p>
                    <p className={styles.muted}>
                      {r.author} ·{' '}
                      <time dateTime={r.createdAt}>
                        {new Date(r.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </time>
                    </p>
                  </article>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className={styles.muted}>No reviews yet. Bought it? Tell others how it fits.</p>
        )}
      </section>
    </div>
  );
}
