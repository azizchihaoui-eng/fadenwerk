'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ProductCard } from '@fadenwerk/shared';
import { useAccount } from '@/components/account/AccountProvider';
import { useAnnounce } from '@/components/ui/Announcer';
import { apiFetch } from '@/lib/client-api';

/**
 * Wishlist that works logged out (localStorage on this device) and moves into the account on login:
 * the device's items are merged into the saved wishlist, which then becomes the source of truth.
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

const fromServer = (cards: ProductCard[]): WishlistItem[] => cards.map((c) => ({ ...c, addedAt: '' }));

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [ready, setReady] = useState(false);
  const announce = useAnnounce();
  const { user } = useAccount();
  const userId = user?.id ?? null;

  useEffect(() => {
    let cancelled = false;
    if (userId === null) {
      setItems(read());
      setReady(true);
      const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && setItems(read());
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    }
    // Signed in: merge what's saved on this device, then use the account's list
    apiFetch<ProductCard[]>('/account/wishlist/merge', {
      method: 'POST',
      body: JSON.stringify({ slugs: read().map((i) => i.slug) }),
    }).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setItems(fromServer(result.data));
        write([]); // now kept in the account
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const updateLocal = useCallback((next: (prev: WishlistItem[]) => WishlistItem[]) => {
    setItems((prev) => {
      const value = next(prev);
      write(value);
      return value;
    });
  }, []);

  const value = useMemo<WishlistContextValue>(() => {
    const has = (slug: string) => items.some((i) => i.slug === slug);
    return {
      items,
      ready,
      has,
      toggle: (product) => {
        const exists = has(product.slug);
        announce(exists ? `Removed ${product.name} from your wishlist` : `Saved ${product.name} to your wishlist`);
        if (userId !== null) {
          // Optimistic, then replaced by the server's answer
          setItems((prev) =>
            exists ? prev.filter((i) => i.slug !== product.slug) : [{ ...product, addedAt: new Date().toISOString() }, ...prev],
          );
          apiFetch<ProductCard[]>(`/account/wishlist/${product.slug}`, { method: exists ? 'DELETE' : 'PUT' }).then(
            (r) => r.ok && setItems(fromServer(r.data)),
          );
          return;
        }
        updateLocal((prev) =>
          exists ? prev.filter((i) => i.slug !== product.slug) : [{ ...product, addedAt: new Date().toISOString() }, ...prev],
        );
      },
      remove: (slug) => {
        if (userId !== null) {
          setItems((prev) => prev.filter((i) => i.slug !== slug));
          apiFetch<ProductCard[]>(`/account/wishlist/${slug}`, { method: 'DELETE' });
          return;
        }
        updateLocal((prev) => prev.filter((i) => i.slug !== slug));
      },
    };
  }, [items, ready, userId, updateLocal, announce]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside <WishlistProvider>');
  return ctx;
}
