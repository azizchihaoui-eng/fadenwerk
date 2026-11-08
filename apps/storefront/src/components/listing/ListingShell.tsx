'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { createContext, useCallback, useContext, useMemo, useOptimistic, useTransition, type ReactNode } from 'react';
import { updateQuery } from '@/lib/listing';
import styles from './listing.module.scss';

interface ListingNav {
  /** Change URL filters; the server re-renders the results. */
  apply(changes: Record<string, string | null>): void;
  pending: boolean;
  params: URLSearchParams;
}

const ListingContext = createContext<ListingNav | null>(null);

export function useListing(): ListingNav {
  const ctx = useContext(ListingContext);
  if (!ctx) throw new Error('useListing must be used inside <ListingShell>');
  return ctx;
}

/**
 * Wraps filters and results. Filter changes push a new URL inside a transition,
 * so the current results stay visible (dimmed, aria-busy) until the new ones arrive.
 */
export function ListingShell({ toolbar, rail, children }: { toolbar: ReactNode; rail: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const current = useMemo(() => searchParams.toString(), [searchParams]);
  // Controls reflect a click immediately; the URL (and results) catch up when the server answers.
  const [optimistic, setOptimistic] = useOptimistic(current, (_state, next: string) => next);
  const params = useMemo(() => new URLSearchParams(optimistic), [optimistic]);

  const apply = useCallback(
    (changes: Record<string, string | null>) => {
      const query = updateQuery(optimistic, changes);
      startTransition(() => {
        setOptimistic(query.replace(/^\?/, ''));
        router.push(`${pathname}${query}`, { scroll: false });
      });
    },
    [router, pathname, optimistic, setOptimistic],
  );

  return (
    <ListingContext.Provider value={{ apply, pending, params }}>
      {toolbar}
      <div className={styles.body}>
        <aside className={styles.rail} aria-label="Filters">
          {rail}
        </aside>
        <div className={styles.results} aria-busy={pending} data-pending={pending || undefined}>
          {children}
        </div>
      </div>
    </ListingContext.Provider>
  );
}
