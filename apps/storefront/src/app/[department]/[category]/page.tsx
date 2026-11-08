import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { productListQuerySchema, type CategoryNode, type ShopDepartment } from '@fadenwerk/shared';
import { ProductListing, type Crumb } from '@/components/listing/ProductListing';
import { getCategories, getProducts } from '@/lib/api';
import { listingPath } from '@/lib/listing';
import { DEPARTMENTS, isDepartment } from '@/lib/site';

type SearchParams = Record<string, string | string[] | undefined>;
interface Props {
  params: Promise<{ department: string; category: string }>;
  searchParams: Promise<SearchParams>;
}

function resolveCategory(tree: CategoryNode[], slug: string) {
  if (slug === 'all') return { kind: 'all' as const };
  const group = tree.find((g) => g.slug === slug);
  if (group) return { kind: 'group' as const, node: group, group };
  for (const g of tree) {
    const leaf = g.children.find((c) => c.slug === slug);
    if (leaf) return { kind: 'leaf' as const, node: leaf, group: g };
  }
  return null;
}

/** Turns URL params into a valid query. Invalid values are dropped rather than failing the page. */
function parseQuery(sp: SearchParams, department: ShopDepartment, category: string | undefined) {
  const flat: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') flat[k] = v;
  const full = productListQuerySchema.safeParse({ ...flat, department, category });
  if (full.success) return full.data;
  // Retry key by key, keeping only the values that are valid on their own
  const kept: Record<string, string> = {};
  for (const [k, v] of Object.entries(flat)) {
    if (productListQuerySchema.safeParse({ [k]: v }).success) kept[k] = v;
  }
  const partial = productListQuerySchema.safeParse({ ...kept, department, category });
  return partial.success ? partial.data : productListQuerySchema.parse({ department, category });
}

function titleFor(resolved: NonNullable<ReturnType<typeof resolveCategory>>, sp: SearchParams, possessive: string) {
  if (resolved.kind !== 'all') return resolved.node.name;
  if (sp.sale === 'true') return 'Sale';
  if (typeof sp.q === 'string' && sp.q.toLowerCase() === 'linen') return 'The linen edit';
  if (sp.sort === 'newest') return 'New in';
  if (sp.sort === 'bestsellers') return 'Bestsellers';
  return `All ${possessive.toLowerCase()}`;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ department, category }, sp] = await Promise.all([params, searchParams]);
  const dept = DEPARTMENTS.find((d) => d.slug === department);
  if (!dept) return {};
  const resolved = resolveCategory(await getCategories(dept.slug), category);
  if (!resolved) return {};
  const title = titleFor(resolved, sp, dept.possessive);
  const filtered = Object.keys(sp).some((k) => !['page'].includes(k));
  return {
    title: resolved.kind === 'all' ? `${dept.possessive} ${title.replace(/^All /, '')}` : `${dept.possessive} ${title.toLowerCase()}`,
    description: `Shop ${dept.possessive.toLowerCase()} ${title.toLowerCase()} at Fadenwerk. Free delivery from €60, free returns for 30 days.`,
    alternates: { canonical: listingPath(dept.slug, category) },
    // Filter combinations are endless; keep them out of search indexes, follow their links.
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const [{ department, category }, sp] = await Promise.all([params, searchParams]);
  if (!isDepartment(department)) notFound();
  const dept = DEPARTMENTS.find((d) => d.slug === department)!;
  const tree = await getCategories(department);
  const resolved = resolveCategory(tree, category);
  if (!resolved) notFound();

  const query = parseQuery(sp, department, resolved.kind === 'all' ? undefined : category);
  const data = await getProducts(query);

  const crumbs: Crumb[] = [{ label: 'Home', href: '/' }, { label: dept.label, href: `/${department}` }];
  if (resolved.kind === 'leaf') crumbs.push({ label: resolved.group.name, href: listingPath(department, resolved.group.slug) });
  crumbs.push({ label: titleFor(resolved, sp, dept.possessive) });

  const related =
    resolved.kind === 'all'
      ? tree.map((g) => ({ label: g.name, href: listingPath(department, g.slug) }))
      : resolved.group.children.map((c) => ({ label: c.name, href: listingPath(department, c.slug), current: c.slug === category }));

  return (
    <ProductListing
      title={titleFor(resolved, sp, dept.possessive)}
      eyebrow={dept.label}
      crumbs={crumbs}
      basePath={listingPath(department, category)}
      searchParams={sp}
      data={data}
      related={related}
    />
  );
}
