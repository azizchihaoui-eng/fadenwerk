'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ProductCard } from '@fadenwerk/shared';
import { useAnnounce } from '@/components/ui/Announcer';

/**
 * Wishlist for logged-out shoppers, kept in localStorage on this device.
 * Stores a snapshot of each card so the wishlist page renders without another request.
 * (Merging into the account on login comes with accounts in milestone 3.)
 */
export type WishlistItem = ProductCard & { addedAt: string };

interface WishlistContextValue {
  items: WishlistItem[];
  ready: boolean;
  has(slug: string): boolean;
  toggle(product: ProductCard): void;
  remove(slug: string): void;
}

const STORAGE_KEY = 'fw_wishlist_v1';
const WishlistContext = createContext<WishlistContextValue | null>(null);

function read(): WishlistItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as WishlistItem[]) : [];
  } catch {
    return [];
  }
}

function write(items: WishlistItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Private mode or storage full: the wishlist simply won't persist.
  }
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [ready, setReady] = useState(false);
  const announce = useAnnounce();

  useEffect(() => {
    setItems(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && setItems(read());
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const update = useCallback((next: (prev: WishlistItem[]) => WishlistItem[]) => {
    setItems((prev) => {
      const value = next(prev);
      write(value);
      return value;
    });
  }, []);

  const value = useMemo<WishlistContextValue>(
    () => ({
      items,
      ready,
      has: (slug) => items.some((i) => i.slug === slug),
      toggle: (product) => {
        const exists = items.some((i) => i.slug === product.slug);
        update((prev) =>
          exists ? prev.filter((i) => i.slug !== product.slug) : [{ ...product, addedAt: new Date().toISOString() }, ...prev],
        );
        announce(exists ? `Removed ${product.name} from your wishlist` : `Saved ${product.name} to your wishlist`);
      },
      remove: (slug) => update((prev) => prev.filter((i) => i.slug !== slug)),
    }),
    [items, ready, update, announce],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside <WishlistProvider>');
  return ctx;
}
