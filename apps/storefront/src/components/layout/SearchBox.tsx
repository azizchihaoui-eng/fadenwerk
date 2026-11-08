'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { formatPrice, type ShopDepartment, type SuggestResponse } from '@fadenwerk/shared';
import { cx } from '@/components/ui/Button';
import { SearchIcon, CloseIcon } from '@/components/ui/icons';
import { ProductPhoto } from '@/components/product/ProductPhoto';
import { ProductVisual } from '@/components/product/ProductVisual';
import type { ProductImage } from '@fadenwerk/shared';
import { apiFetch } from '@/lib/client-api';
import { listingPath } from '@/lib/listing';
import styles from './search.module.scss';

const POPULAR = ['linen shirt', 'white sneakers', 'overshirt', 'wide trousers', 'tote bag'];

type Option =
  | { kind: 'term'; label: string; href: string }
  | { kind: 'category'; label: string; count: number; href: string }
  | { kind: 'product'; label: string; category: string; price: number; compareAt: number | null; colour?: string; image: ProductImage | null; href: string };

function highlight(text: string, query: string): ReactNode {
  const q = query.trim();
  if (q.length < 2) return text;
  const index = text.toLowerCase().indexOf(q.toLowerCase());
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + q.length)}</mark>
      {text.slice(index + q.length)}
    </>
  );
}

/**
 * Search field with suggestions (ARIA 1.2 combobox). Arrow keys move through suggestions,
 * Enter opens one or searches for the typed text, Esc closes. "/" focuses the field from anywhere.
 */
export function SearchBox({ department, className }: { department: ShopDepartment; className?: string }) {
  const router = useRouter();
  const uid = useId();
  const listId = `${uid}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  // A cut-off hint ("Search lin") looks broken: in a narrow box, just say "Search"
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const observer = new ResizeObserver(([entry]) => setNarrow((entry?.contentRect.width ?? 999) < 250));
    observer.observe(input);
    return () => observer.disconnect();
  }, []);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [result, setResult] = useState<SuggestResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const trimmed = query.trim();

  // Fetch suggestions, debounced, cancelling stale requests
  useEffect(() => {
    if (trimmed.length < 2) {
      setResult(null);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      const params = new URLSearchParams({ q: trimmed, department });
      const res = await apiFetch<SuggestResponse>(`/search/suggest?${params}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setLoading(false);
      if (res.ok) setResult(res.data);
    }, 150);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [trimmed, department]);

  // "/" focuses the search field, unless the shopper is typing somewhere else
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const options = useMemo<Option[]>(() => {
    if (trimmed.length < 2) {
      return POPULAR.map((t) => ({ kind: 'term', label: t, href: `/search?q=${encodeURIComponent(t)}` }));
    }
    if (!result) return [];
    return [
      ...result.terms.map((t): Option => ({ kind: 'term', label: t, href: `/search?q=${encodeURIComponent(t)}` })),
      ...result.categories.map(
        (c): Option => ({ kind: 'category', label: c.name, count: c.productCount, href: listingPath(department, c.slug) }),
      ),
      ...result.products.map(
        (p): Option => ({ kind: 'product', label: p.name, category: p.category, price: p.price, compareAt: p.compareAt, colour: p.colours[0]?.hex, image: p.image, href: `/p/${p.slug}` }),
      ),
    ];
  }, [trimmed, result, department]);

  useEffect(() => setActive(-1), [options]);

  const go = (href: string) => {
    setOpen(false);
    inputRef.current?.blur();
    router.push(href);
  };

  const submit = () => {
    if (trimmed.length === 0) return;
    go(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (options.length ? (i + 1) % options.length : -1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (options.length ? (i <= 0 ? options.length - 1 : i - 1) : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const option = options[active];
      if (open && option) go(option.href);
      else submit();
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
      } else if (query) {
        setQuery('');
      }
    }
  };

  const optionId = (i: number) => `${uid}-opt-${i}`;
  const groups: Array<{ title: string; kind: Option['kind'] }> =
    trimmed.length < 2
      ? [{ title: 'Popular right now', kind: 'term' }]
      : [
          { title: 'Searches', kind: 'term' },
          { title: 'Categories', kind: 'category' },
          { title: 'Products', kind: 'product' },
        ];
  const showPanel = open && (options.length > 0 || (trimmed.length >= 2 && !loading));

  const renderOption = (option: Option, i: number) => (
    <li
      key={`${option.kind}-${option.href}`}
      id={optionId(i)}
      role="option"
      aria-selected={active === i}
      className={cx(styles.option, styles[option.kind], active === i && styles.active)}
      onMouseEnter={() => setActive(i)}
      onClick={() => go(option.href)}
    >
      {option.kind === 'product' ? (
        <>
          <span className={styles.thumb}>
            {option.image ? <ProductPhoto image={option.image} sizes="44px" /> : <ProductVisual category={option.category} colour={option.colour} />}
          </span>
          <span className={styles.productText}>
            <span>{highlight(option.label, trimmed)}</span>
            <span className={cx(styles.muted, 'tabular')}>{formatPrice(option.price)}</span>
          </span>
        </>
      ) : option.kind === 'category' ? (
        <>
          <span>{highlight(option.label, trimmed)}</span>
          <span className={cx(styles.muted, 'tabular')}>{option.count}</span>
        </>
      ) : (
        <>
          <SearchIcon size={16} className={styles.optionIcon} />
          <span>{highlight(option.label, trimmed)}</span>
        </>
      )}
    </li>
  );

  return (
    <div
      className={cx(styles.search, className)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor={`${uid}-input`} className="visually-hidden">
          Search the shop
        </label>
        <SearchIcon className={styles.icon} />
        <input
          ref={inputRef}
          id={`${uid}-input`}
          type="search"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          enterKeyHint="search"
          placeholder={narrow ? 'Search' : 'Search linen shirts, sneakers, lines…'}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className={styles.input}
        />
        {query ? (
          <button
            type="button"
            className={styles.clear}
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
          >
            <CloseIcon size={16} />
          </button>
        ) : (
          <kbd className={styles.kbd} aria-hidden="true">
            /
          </kbd>
        )}
      </form>

      <div className={styles.panel} hidden={!showPanel} onMouseDown={(e) => e.preventDefault()}>
        <ul id={listId} role="listbox" aria-label="Search suggestions" className={styles.listbox}>
          {groups.map((group) => {
            const items = options.map((o, i) => [o, i] as const).filter(([o]) => o.kind === group.kind);
            if (items.length === 0) return null;
            return (
              <li key={group.kind} role="presentation" className={cx(styles.group, styles[`group_${group.kind}`])}>
                <p className={styles.groupTitle} aria-hidden="true">
                  {group.title}
                </p>
                <ul role="group" aria-label={group.title} className={group.kind === 'term' && trimmed.length < 2 ? styles.chips : styles.list}>
                  {items.map(([o, i]) => renderOption(o, i))}
                </ul>
              </li>
            );
          })}
        </ul>
        {trimmed.length >= 2 && !loading && options.length === 0 ? (
          <p className={styles.noResults}>No suggestions for “{trimmed}”. Press Enter to search anyway.</p>
        ) : null}
      </div>
      <p className="visually-hidden" aria-live="polite">
        {showPanel && trimmed.length >= 2 && !loading ? `${options.length} suggestions` : ''}
      </p>
    </div>
  );
}
