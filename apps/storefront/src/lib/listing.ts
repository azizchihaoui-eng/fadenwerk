import type { ShopDepartment } from '@fadenwerk/shared';

/** URL of a category page. "all" lists every product in the department. */
export function listingPath(department: ShopDepartment, category?: string | null): string {
  return `/${department}/${category || 'all'}`;
}

type ParamSource = URLSearchParams | string | Record<string, string | string[] | undefined>;

function toParams(source: ParamSource): URLSearchParams {
  if (source instanceof URLSearchParams) return new URLSearchParams(source);
  if (typeof source === 'string') return new URLSearchParams(source);
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) continue;
    sp.set(key, Array.isArray(value) ? value.join(',') : value);
  }
  return sp;
}

/**
 * Applies changes to the current query string. `null` removes a key.
 * Any filter change sends the shopper back to page 1, unless the change is the page itself.
 */
export function updateQuery(current: ParamSource, changes: Record<string, string | null>): string {
  const sp = toParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === '') sp.delete(key);
    else sp.set(key, value);
  }
  if (!('page' in changes)) sp.delete('page');
  if (sp.get('page') === '1') sp.delete('page');
  const s = sp.toString().replace(/%2C/g, ',');
  return s ? `?${s}` : '';
}

/** Adds or removes one value of a comma-separated filter, e.g. size=M,L. Returns null when empty. */
export function toggleListValue(current: string | null | undefined, value: string): string | null {
  const values = (current ?? '').split(',').filter(Boolean);
  const next = values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
  return next.length > 0 ? next.join(',') : null;
}

export const PRICE_RANGES: ReadonlyArray<{ label: string; min?: number; max?: number }> = [
  { label: 'Under €50', max: 49 },
  { label: '€50 – €100', min: 50, max: 100 },
  { label: '€100 – €150', min: 100, max: 150 },
  { label: '€150 and up', min: 150 },
];

export const SORT_OPTIONS = [
  { value: 'bestsellers', label: 'Bestsellers' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
] as const;
