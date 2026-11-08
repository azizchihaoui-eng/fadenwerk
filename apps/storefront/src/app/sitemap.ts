import type { MetadataRoute } from 'next';
import { getCategories, getProducts } from '@/lib/api';
import { listingPath } from '@/lib/listing';
import { SITE_URL } from '@/lib/site';

// Rendered on request (not at build time), so building doesn't need a running API.
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/help`, changeFrequency: 'monthly', priority: 0.3 },
  ];
  for (const department of ['women', 'men'] as const) {
    entries.push({ url: `${SITE_URL}/${department}`, changeFrequency: 'daily', priority: 0.9 });
    for (const group of await getCategories(department)) {
      entries.push({ url: `${SITE_URL}${listingPath(department, group.slug)}`, changeFrequency: 'daily', priority: 0.8 });
      for (const child of group.children) {
        entries.push({ url: `${SITE_URL}${listingPath(department, child.slug)}`, changeFrequency: 'daily', priority: 0.7 });
      }
    }
  }
  // Every product, page by page
  for (let page = 1; ; page++) {
    const { items, pageCount } = await getProducts({ pageSize: 60, page, sort: 'newest' });
    for (const p of items) entries.push({ url: `${SITE_URL}/p/${p.slug}`, changeFrequency: 'weekly', priority: 0.6 });
    if (page >= pageCount) break;
  }
  return entries;
}
