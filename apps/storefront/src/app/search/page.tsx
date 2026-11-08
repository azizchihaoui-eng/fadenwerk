import type { Metadata } from 'next';
import { productListQuerySchema } from '@fadenwerk/shared';
import { ProductListing } from '@/components/listing/ProductListing';
import { ButtonLink } from '@/components/ui/Button';
import { getProducts } from '@/lib/api';
import styles from './search.module.scss';

type SearchParams = Record<string, string | string[] | undefined>;

export const metadata: Metadata = { title: 'Search', robots: { index: false, follow: true } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const flat: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') flat[k] = v;
  const parsed = productListQuerySchema.safeParse(flat);
  const q = parsed.success ? parsed.data.q : undefined;

  if (!parsed.success || !q) {
    return (
      <div className={`container ${styles.prompt}`}>
        <h1>Search</h1>
        <p>Type what you’re looking for in the search field above, for example “linen shirt” or “boots”.</p>
        <div className={styles.links}>
          <ButtonLink href="/women/all?sort=newest" variant="secondary">
            New in for women
          </ButtonLink>
          <ButtonLink href="/men/all?sort=newest" variant="secondary">
            New in for men
          </ButtonLink>
        </div>
      </div>
    );
  }

  const data = await getProducts(parsed.data);
  return (
    <ProductListing
      title={`“${q}”`}
      eyebrow="Search results"
      crumbs={[{ label: 'Home', href: '/' }, { label: 'Search' }]}
      basePath="/search"
      clearHref={`/search?q=${encodeURIComponent(q)}`}
      searchParams={sp}
      data={data}
      emptyHint={`We couldn’t find anything for “${q}”. Check the spelling, or try a broader word like “shirt” or “boots”.`}
    />
  );
}
