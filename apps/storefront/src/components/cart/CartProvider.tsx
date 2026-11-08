'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Cart } from '@fadenwerk/shared';
import { FREE_SHIPPING_THRESHOLD_CENTS } from '@fadenwerk/shared';
import { useAccount } from '@/components/account/AccountProvider';
import { useAnnounce } from '@/components/ui/Announcer';
import { apiFetch } from '@/lib/client-api';

/** On a stock problem, `maxQuantity` is how many units are really available right now. */
type Outcome = { ok: true } | { ok: false; message: string; error?: string; maxQuantity?: number };

interface CartContextValue {
  cart: Cart;
  ready: boolean;
  /** SKU currently being changed, for per-line pending states. */
  pending: string | null;
  isOpen: boolean;
  open(): void;
  close(): void;
  add(sku: string, quantity: number, label: string): Promise<Outcome>;
  setQuantity(sku: string, quantity: number): Promise<Outcome>;
  /** Re-read the bag from the server (after checkout). */
  reload(): Promise<void>;
  remove(sku: string, label: string): Promise<Outcome>;
}

const EMPTY: Cart = { lines: [], itemCount: 0, subtotal: 0, shipping: 0, total: 0, freeShippingRemaining: FREE_SHIPPING_THRESHOLD_CENTS };
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(EMPTY);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [isOpen, setOpen] = useState(false);
  const announce = useAnnounce();
  // Reload after signing in or out: the bag may have been merged with the account's
  const { version } = useAccount();

  useEffect(() => {
    let cancelled = false;
    apiFetch<Cart>('/cart').then((result) => {
      if (cancelled) return;
      if (result.ok) setCart(result.data);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const run = useCallback(async (sku: string, request: () => ReturnType<typeof apiFetch<Cart>>): Promise<Outcome> => {
    setPending(sku);
    const result = await request();
    setPending(null);
    if (!result.ok) return { ok: false, message: result.message, error: result.error, maxQuantity: result.maxQuantity };
    setCart(result.data);
    return { ok: true };
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      ready,
      pending,
      isOpen,
      open: () => setOpen(true),
      close: () => setOpen(false),
      add: async (sku, quantity, label) => {
        const outcome = await run(sku, () => apiFetch<Cart>('/cart/items', { method: 'POST', body: JSON.stringify({ sku, quantity }) }));
        if (outcome.ok) {
          announce(`Added ${label} to your bag`);
          setOpen(true);
        }
        return outcome;
      },
      reload: async () => {
        const result = await apiFetch<Cart>('/cart');
        if (result.ok) setCart(result.data);
      },
      setQuantity: (sku, quantity) =>
        run(sku, () => apiFetch<Cart>(`/cart/items/${sku}`, { method: 'PATCH', body: JSON.stringify({ quantity }) })),
      remove: async (sku, label) => {
        const outcome = await run(sku, () => apiFetch<Cart>(`/cart/items/${sku}`, { method: 'DELETE' }));
        if (outcome.ok) announce(`Removed ${label} from your bag`);
        return outcome;
      },
    }),
    [cart, ready, pending, isOpen, run, announce],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
