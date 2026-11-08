'use client';

import { useEffect, useRef } from 'react';
import { formatPrice, type ProductFacets } from '@fadenwerk/shared';
import { Button, cx, iconButtonClass } from '@/components/ui/Button';
import { CloseIcon, FilterIcon } from '@/components/ui/icons';
import { PRICE_RANGES, SORT_OPTIONS, toggleListValue } from '@/lib/listing';
import { useListing } from './ListingShell';
import styles from './listing.module.scss';

const list = (value: string | null) => (value ? value.split(',').filter(Boolean) : []);

/** The filter groups. Rendered in the desktop rail and inside the mobile sheet. */
export function FilterPanel({ facets, idPrefix }: { facets: ProductFacets; idPrefix: string }) {
  const { apply, params } = useListing();
  const sizes = list(params.get('size'));
  const colours = list(params.get('colour'));
  const lines = list(params.get('line'));
  const min = params.get('minPrice');
  const max = params.get('maxPrice');
  const sale = params.get('sale') === 'true';

  const sizeGroups = [
    { group: 'clothing', title: 'Clothing' },
    { group: 'shoes', title: 'Shoes (EU)' },
  ]
    .map((g) => ({ ...g, options: facets.sizes.filter((s) => s.group === g.group) }))
    .filter((g) => g.options.length > 0);

  return (
    <div className={styles.panel}>
      {sizeGroups.length > 0 ? (
        <details open className={styles.group}>
          <summary>
            Size {sizes.length > 0 ? <span className={styles.count}>{sizes.length}</span> : null}
          </summary>
          {sizeGroups.map((g) => (
            <fieldset key={g.group} className={styles.sizeSet}>
              <legend className={sizeGroups.length > 1 ? styles.subLegend : 'visually-hidden'}>{g.title}</legend>
              <div className={styles.sizes}>
                {g.options.map((s) => {
                  const on = sizes.includes(s.value);
                  return (
                    <button
                      key={s.value}
                      type="button"
                      aria-pressed={on}
                      className={styles.size}
                      onClick={() => apply({ size: toggleListValue(params.get('size'), s.value) })}
                      title={`${s.count} styles`}
                    >
                      {s.value}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </details>
      ) : null}

      {facets.colours.length > 0 ? (
        <details open className={styles.group}>
          <summary>
            Colour {colours.length > 0 ? <span className={styles.count}>{colours.length}</span> : null}
          </summary>
          <fieldset>
            <legend className="visually-hidden">Colour</legend>
            <ul role="list" className={styles.checks}>
              {facets.colours.map((c) => (
                <li key={c.value}>
                  <label className={styles.check}>
                    <input
                      type="checkbox"
                      checked={colours.includes(c.value)}
                      onChange={() => apply({ colour: toggleListValue(params.get('colour'), c.value) })}
                    />
                    <span className={styles.swatch} style={{ background: c.hex }} aria-hidden="true" />
                    <span>{c.label}</span>
                    <span className={styles.facetCount}>{c.count}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        </details>
      ) : null}

      {facets.lines.length > 0 ? (
        <details open className={styles.group}>
          <summary>
            Line {lines.length > 0 ? <span className={styles.count}>{lines.length}</span> : null}
          </summary>
          <fieldset>
            <legend className="visually-hidden">Line</legend>
            <ul role="list" className={styles.checks}>
              {facets.lines.map((l) => (
                <li key={l.value}>
                  <label className={styles.check}>
                    <input
                      type="checkbox"
                      checked={lines.includes(l.value)}
                      onChange={() => apply({ line: toggleListValue(params.get('line'), l.value) })}
                    />
                    <span>{l.label}</span>
                    <span className={styles.facetCount}>{l.count}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        </details>
      ) : null}

      <details open className={styles.group}>
        <summary>Price</summary>
        <fieldset>
          <legend className="visually-hidden">Price</legend>
          {facets.price ? (
            <p className={styles.priceSpan}>
              {formatPrice(facets.price.min)} – {formatPrice(facets.price.max)}
            </p>
          ) : null}
          <ul role="list" className={styles.checks}>
            <li>
              <label className={styles.check}>
                <input type="radio" name={`${idPrefix}-price`} checked={!min && !max} onChange={() => apply({ minPrice: null, maxPrice: null })} />
                <span>Any price</span>
              </label>
            </li>
            {PRICE_RANGES.map((r) => {
              const checked = (min ?? '') === (r.min?.toString() ?? '') && (max ?? '') === (r.max?.toString() ?? '');
              return (
                <li key={r.label}>
                  <label className={styles.check}>
                    <input
                      type="radio"
                      name={`${idPrefix}-price`}
                      checked={checked}
                      onChange={() => apply({ minPrice: r.min?.toString() ?? null, maxPrice: r.max?.toString() ?? null })}
                    />
                    <span>{r.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </fieldset>
      </details>

      <div className={styles.group}>
        <label className={styles.switchRow}>
          <span>On sale only</span>
          <input type="checkbox" role="switch" checked={sale} onChange={() => apply({ sale: sale ? null : 'true' })} className={styles.switch} />
        </label>
      </div>
    </div>
  );
}

export function SortSelect({ id }: { id: string }) {
  const { apply, params } = useListing();
  return (
    <div className={styles.sort}>
      <label htmlFor={id}>Sort by</label>
      <select id={id} value={params.get('sort') ?? 'bestsellers'} onChange={(e) => apply({ sort: e.target.value === 'bestsellers' ? null : e.target.value })}>
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface Chip {
  key: string;
  label: string;
  changes: Record<string, string | null>;
}

export function AppliedFilters({ facets }: { facets: ProductFacets }) {
  const { apply, params } = useListing();
  const chips: Chip[] = [];
  for (const s of list(params.get('size'))) chips.push({ key: `size-${s}`, label: `Size ${s}`, changes: { size: toggleListValue(params.get('size'), s) } });
  for (const c of list(params.get('colour'))) {
    const label = facets.colours.find((f) => f.value === c)?.label ?? c;
    chips.push({ key: `colour-${c}`, label, changes: { colour: toggleListValue(params.get('colour'), c) } });
  }
  for (const l of list(params.get('line'))) {
    const label = facets.lines.find((f) => f.value === l)?.label ?? l;
    chips.push({ key: `line-${l}`, label, changes: { line: toggleListValue(params.get('line'), l) } });
  }
  const min = params.get('minPrice');
  const max = params.get('maxPrice');
  if (min || max) {
    const label = min && max ? `€${min} – €${max}` : min ? `From €${min}` : `Up to €${max}`;
    chips.push({ key: 'price', label, changes: { minPrice: null, maxPrice: null } });
  }
  if (params.get('sale') === 'true') chips.push({ key: 'sale', label: 'On sale', changes: { sale: null } });
  const q = params.get('q');
  if (q) chips.push({ key: 'q', label: `“${q}”`, changes: { q: null } });

  if (chips.length === 0) return null;
  return (
    <div className={styles.applied}>
      <h2 className="visually-hidden">Active filters</h2>
      <ul role="list">
        {chips.map((chip) => (
          <li key={chip.key}>
            <button type="button" className={styles.chip} onClick={() => apply(chip.changes)} aria-label={`Remove filter: ${chip.label}`}>
              {chip.label}
              <CloseIcon size={14} />
            </button>
          </li>
        ))}
      </ul>
      {chips.length > 1 ? (
        <button
          type="button"
          className={styles.clearAll}
          onClick={() => apply({ size: null, colour: null, line: null, minPrice: null, maxPrice: null, sale: null, q: null })}
        >
          Clear all
        </button>
      ) : null}
    </div>
  );
}

/** Below 1024px: a button that opens filters and sorting in a bottom sheet. */
export function FilterSheet({ facets, total }: { facets: ProductFacets; total: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { params, pending, apply } = useListing();
  const activeCount = ['size', 'colour', 'line'].reduce((n, k) => n + list(params.get(k)).length, 0) +
    (params.get('minPrice') || params.get('maxPrice') ? 1 : 0) +
    (params.get('sale') === 'true' ? 1 : 0);

  useEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);

  return (
    <>
      <Button variant="secondary" size="small" className={styles.sheetButton} onClick={() => ref.current?.showModal()} aria-haspopup="dialog">
        <FilterIcon size={18} />
        Filter &amp; sort
        {activeCount > 0 ? <span className={styles.count}>{activeCount}</span> : null}
      </Button>
      <dialog ref={ref} className={styles.sheet} aria-labelledby="sheet-title" onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
        <div className={styles.sheetInner}>
          <header className={styles.sheetHead}>
            <h2 id="sheet-title">Filter &amp; sort</h2>
            <button type="button" className={iconButtonClass} onClick={() => ref.current?.close()} aria-label="Close filters">
              <CloseIcon />
            </button>
          </header>
          <div className={styles.sheetBody}>
            <details open className={styles.group}>
              <summary>Sort by</summary>
              <ul role="list" className={styles.checks}>
                {SORT_OPTIONS.map((o) => (
                  <li key={o.value}>
                    <label className={styles.check}>
                      <input
                        type="radio"
                        name="sheet-sort"
                        checked={(params.get('sort') ?? 'bestsellers') === o.value}
                        onChange={() => apply({ sort: o.value === 'bestsellers' ? null : o.value })}
                      />
                      <span>{o.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </details>
            <FilterPanel facets={facets} idPrefix="sheet" />
          </div>
          <footer className={styles.sheetFoot}>
            <Button
              variant="secondary"
              onClick={() => apply({ size: null, colour: null, line: null, minPrice: null, maxPrice: null, sale: null })}
              disabled={activeCount === 0}
            >
              Clear all
            </Button>
            <Button onClick={() => ref.current?.close()} aria-live="polite">
              {pending ? 'Updating…' : `Show ${total} ${total === 1 ? 'result' : 'results'}`}
            </Button>
          </footer>
        </div>
      </dialog>
    </>
  );
}

export function ResultCount({ total }: { total: number }) {
  const { pending } = useListing();
  return (
    <p className={cx(styles.resultCount, 'tabular')} aria-live="polite">
      {pending ? 'Updating…' : `${total} ${total === 1 ? 'style' : 'styles'}`}
    </p>
  );
}
