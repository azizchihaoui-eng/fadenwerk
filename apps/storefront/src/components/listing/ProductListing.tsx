import Link from 'next/link';
import type { ProductListResponse } from '@fadenwerk/shared';
import { ProductCard } from '@/components/product/ProductCard';
import { ButtonLink, cx } from '@/components/ui/Button';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';
import { updateQuery } from '@/lib/listing';
import { AppliedFilters, FilterPanel, FilterSheet, ResultCount, SortSelect } from './Filters';
import { ListingShell } from './ListingShell';
import styles from './listing.module.scss';

export interface Crumb {
  label: string;
  href?: string;
}

interface ProductListingProps {
  title: string;
  eyebrow?: string;
  crumbs: Crumb[];
  basePath: string;
  searchParams: Record<string, string | string[] | undefined>;
  data: ProductListResponse;
  related?: Array<{ label: string; href: string; current?: boolean }>;
  emptyHint?: string;
  /** Where "Clear all filters" goes; defaults to basePath. */
  clearHref?: string;
}

function Pagination({ basePath, searchParams, page, pageCount }: { basePath: string; searchParams: ProductListingProps['searchParams']; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;
  const href = (p: number) => `${basePath}${updateQuery(searchParams, { page: String(p) })}`;
  // Show first, last, and two around the current page
  const pages = [...new Set([1, page - 1, page, page + 1, pageCount])].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  return (
    <nav className={styles.pagination} aria-label="Pages">
      {page > 1 ? (
        <Link href={href(page - 1)} className={styles.pageStep} rel="prev">
          <ChevronLeftIcon size={18} /> <span>Previous</span>
        </Link>
      ) : (
        <span />
      )}
      <ol role="list">
        {pages.map((p, i) => (
          <li key={p}>
            {i > 0 && p - pages[i - 1]! > 1 ? <span className={styles.gap} aria-hidden="true">…</span> : null}
            <Link href={href(p)} aria-current={p === page ? 'page' : undefined} className={styles.pageLink} aria-label={`Page ${p}`}>
              {p}
            </Link>
          </li>
        ))}
      </ol>
      {page < pageCount ? (
        <Link href={href(page + 1)} className={styles.pageStep} rel="next">
          <span>Next</span> <ChevronRightIcon size={18} />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className={styles.crumbs}>
      <ol role="list">
        {crumbs.map((c, i) => (
          <li key={c.label}>
            {c.href && i < crumbs.length - 1 ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function ProductListing({ title, eyebrow, crumbs, basePath, searchParams, data, related, emptyHint, clearHref }: ProductListingProps) {
  const from = (data.page - 1) * data.pageSize + 1;
  const to = Math.min(data.total, data.page * data.pageSize);

  return (
    <div className={cx('container', styles.listing)}>
      <Breadcrumbs crumbs={crumbs} />
      <header className={styles.head}>
        <div className={styles.titleRow}>
          {eyebrow ? <span className="care-label">{eyebrow}</span> : null}
          <h1>{title}</h1>
        </div>
        {related && related.length > 0 ? (
          <nav aria-label="Related categories" className={styles.related}>
            <ul role="list">
              {related.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} aria-current={r.current ? 'page' : undefined} className={styles.relatedLink}>
                    {r.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </header>

      <ListingShell
        toolbar={
          <div className={styles.toolbar}>
            <FilterSheet facets={data.facets} total={data.total} />
            <ResultCount total={data.total} />
            <AppliedFilters facets={data.facets} />
            <SortSelect id="sort-desktop" />
          </div>
        }
        rail={<FilterPanel facets={data.facets} idPrefix="rail" />}
      >
        {data.items.length > 0 ? (
          <>
            <ul role="list" className={styles.grid}>
              {data.items.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} headingLevel="h2" />
                </li>
              ))}
            </ul>
            <p className={cx(styles.showing, 'tabular')}>
              Showing {from}–{to} of {data.total}
            </p>
            <Pagination basePath={basePath} searchParams={searchParams} page={data.page} pageCount={data.pageCount} />
          </>
        ) : (
          <div className={styles.empty}>
            <h2>Nothing matches these filters</h2>
            <p>{emptyHint ?? 'Try removing a filter, or pick another size or colour.'}</p>
            <ButtonLink href={clearHref ?? basePath} variant="secondary">
              Clear all filters
            </ButtonLink>
          </div>
        )}
      </ListingShell>
    </div>
  );
}
