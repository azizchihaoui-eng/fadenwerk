import Link from 'next/link';
import type { ShopDepartment } from '@fadenwerk/shared';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductVisual } from '@/components/product/ProductVisual';
import { ButtonLink, cx } from '@/components/ui/Button';
import { ArrowRightIcon } from '@/components/ui/icons';
import { getCategories, getProducts } from '@/lib/api';
import { listingPath } from '@/lib/listing';
import { CAMPAIGNS, departmentLabel, TRENDING } from '@/lib/site';
import { Hero } from './Hero';
import { ProductRail } from './ProductRail';
import styles from './home.module.scss';

const TILE_LOOKS: Record<string, { category: string; colour: string; ground: string }> = {
  clothing: { category: 'knitwear', colour: '#3f4a6b', ground: '#d9cfbe' },
  shoes: { category: 'sneakers', colour: '#f2f0ea', ground: '#6e7b5c' },
  accessories: { category: 'bags', colour: '#8a5a3b', ground: '#c8b99a' },
};

export async function HomePage({ department }: { department: ShopDepartment }) {
  const campaign = CAMPAIGNS[department];
  const [newIn, bestsellers, linen, tree] = await Promise.all([
    getProducts({ department, sort: 'newest', pageSize: 10 }),
    getProducts({ department, sort: 'bestsellers', pageSize: 8 }),
    getProducts({ department, q: 'linen', pageSize: 3 }),
    getCategories(department),
  ]);
  const label = departmentLabel(department);

  return (
    <>
      <nav className={cx('container', styles.trending)} aria-label="Trending">
        <span className={styles.trendingLabel} aria-hidden="true">
          Trending
        </span>
        <ul role="list">
          {TRENDING.map((t) => (
            <li key={t.label}>
              <Link href={`${listingPath(department)}?${t.query}`} className={styles.chip}>
                <span className={styles.chipDot} style={{ background: t.tone }} aria-hidden="true" />
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className={styles.heroWrap}>
        <Hero campaign={campaign} />
      </div>

      <section className={cx('container', styles.section)} aria-labelledby="shop-by-category">
        <div className={styles.sectionHead}>
          <h2 id="shop-by-category">Shop {label.toLowerCase()}</h2>
        </div>
        <ul role="list" className={styles.tiles}>
          {tree.map((group) => {
            const look = TILE_LOOKS[group.slug] ?? TILE_LOOKS.clothing!;
            return (
              <li key={group.slug}>
                <Link href={listingPath(department, group.slug)} className={styles.tile}>
                  <span className={styles.tileMedia} style={{ background: look.ground }}>
                    <ProductVisual category={look.category} colour={look.colour} />
                  </span>
                  <span className={styles.tileText}>
                    <span className="care-label">{group.name}</span>
                    <span className={styles.tileCount}>{group.productCount} styles</span>
                  </span>
                </Link>
              </li>
            );
          })}
          <li>
            <Link href={`${listingPath(department)}?sale=true`} className={styles.tile}>
              <span className={cx(styles.tileMedia, styles.saleTile)}>
                <span className={styles.saleText}>Up to −30&nbsp;%</span>
              </span>
              <span className={styles.tileText}>
                <span className="care-label">Sale</span>
                <span className={styles.tileCount}>Selected styles</span>
              </span>
            </Link>
          </li>
        </ul>
      </section>

      <ProductRail title="New in" href={`${listingPath(department)}?sort=newest`} linkLabel="View all new in" products={newIn.items} />

      {linen.items.length > 0 ? (
        <section className={cx('container', styles.section)} aria-labelledby="linen-edit">
          <div className={styles.editorial}>
            <div className={styles.editorialMedia} aria-hidden="true">
              <ProductVisual category="shirts" colour="#e6decf" className={styles.editorialA} />
              <ProductVisual category="trousers" colour="#b7a98f" className={styles.editorialB} />
            </div>
            <div className={styles.editorialCopy}>
              <span className="care-label">The edit</span>
              <h2 id="linen-edit">The linen edit</h2>
              <p>
                European linen, washed until it’s soft from the first wear. It keeps you cool, creases in the right places and
                gets better every summer.
              </p>
              <ul role="list" className={styles.editorialProducts}>
                {linen.items.map((p) => (
                  <li key={p.id}>
                    {/* Three small cards in the narrower editorial column */}
                    <ProductCard product={p} sizes="(min-width: 1024px) 14vw, 30vw" />
                  </li>
                ))}
              </ul>
              <ButtonLink href={`${listingPath(department)}?q=linen`} variant="secondary">
                Shop all linen <ArrowRightIcon size={16} />
              </ButtonLink>
            </div>
          </div>
        </section>
      ) : null}

      <section className={cx('container', styles.section)} aria-labelledby="bestsellers">
        <div className={styles.sectionHead}>
          <h2 id="bestsellers">Bestsellers</h2>
          <Link href={`${listingPath(department)}?sort=bestsellers`} className={styles.viewAll}>
            View all <ArrowRightIcon size={16} />
          </Link>
        </div>
        <ul role="list" className={styles.grid}>
          {bestsellers.items.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
