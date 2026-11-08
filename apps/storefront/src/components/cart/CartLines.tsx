'use client';

import Link from 'next/link';
import { useState } from 'react';
import { formatPrice, type CartLine } from '@fadenwerk/shared';
import { cx } from '@/components/ui/Button';
import { ProductPhoto } from '@/components/product/ProductPhoto';
import { ProductVisual } from '@/components/product/ProductVisual';
import { MinusIcon, PlusIcon, TrashIcon } from '@/components/ui/icons';
import { useCart } from './CartProvider';
import styles from './cart.module.scss';

function Line({ line, compact, onNavigate }: { line: CartLine; compact: boolean; onNavigate?: () => void }) {
  const { setQuantity, remove, pending } = useCart();
  const [error, setError] = useState<string | null>(null);
  const busy = pending === line.sku;
  const label = `${line.name}, ${line.colour.name}, size ${line.size}`;
  const errorId = `err-${line.sku}`;

  const change = async (quantity: number) => {
    setError(null);
    const outcome = quantity === 0 ? await remove(line.sku, label) : await setQuantity(line.sku, quantity);
    if (!outcome.ok) setError(outcome.message);
  };

  const problem =
    line.problem === 'out_of_stock'
      ? 'Sold out since you added it. Please remove it to continue.'
      : line.problem === 'not_enough_stock'
        ? `Only ${line.maxQuantity} left. Please lower the quantity.`
        : null;

  return (
    <li className={cx(styles.line, compact && styles.compact)} aria-busy={busy}>
      <Link href={`/p/${line.productSlug}?colour=${line.colour.slug}`} className={styles.thumb} onClick={onNavigate} tabIndex={-1} aria-hidden="true">
        {line.image ? <ProductPhoto image={line.image} sizes="120px" /> : <ProductVisual category={line.category} colour={line.colour.hex} />}
      </Link>
      <div className={styles.lineBody}>
        <div className={styles.lineTop}>
          <h3 className={styles.lineName}>
            <Link href={`/p/${line.productSlug}?colour=${line.colour.slug}`} onClick={onNavigate}>
              {line.name}
            </Link>
          </h3>
          <p className={cx(styles.lineTotal, 'tabular')}>{formatPrice(line.lineTotal)}</p>
        </div>
        <p className={styles.meta}>
          {line.colour.name} · {line.size}
          {line.quantity > 1 ? <span className="tabular"> · {formatPrice(line.price)} each</span> : null}
        </p>

        <div className={styles.controls}>
          <div className={styles.stepper} role="group" aria-label={`Quantity of ${label}`}>
            <button
              type="button"
              onClick={() => change(line.quantity - 1)}
              disabled={busy}
              aria-label={line.quantity === 1 ? `Remove ${label}` : 'Decrease quantity'}
              aria-describedby={error ? errorId : undefined}
            >
              {line.quantity === 1 ? <TrashIcon size={16} /> : <MinusIcon size={16} />}
            </button>
            <span className="tabular" aria-live="polite">
              <span className="visually-hidden">Quantity </span>
              {line.quantity}
            </span>
            <button
              type="button"
              onClick={() => change(line.quantity + 1)}
              disabled={busy || line.quantity >= line.maxQuantity}
              aria-label="Increase quantity"
              aria-describedby={error ? errorId : undefined}
            >
              <PlusIcon size={16} />
            </button>
          </div>
          {line.quantity > 1 ? (
            <button type="button" className={styles.removeLink} onClick={() => change(0)} disabled={busy}>
              Remove<span className="visually-hidden"> {label}</span>
            </button>
          ) : null}
        </div>

        {problem || error ? (
          <p id={errorId} className={styles.problem} role="alert">
            {error ?? problem}
          </p>
        ) : null}
      </div>
    </li>
  );
}

export function CartLines({ compact = false, onNavigate }: { compact?: boolean; onNavigate?: () => void }) {
  const { cart } = useCart();
  return (
    <ul role="list" className={styles.lines}>
      {cart.lines.map((line) => (
        <Line key={line.sku} line={line} compact={compact} onNavigate={onNavigate} />
      ))}
    </ul>
  );
}

/** The thread as progress: how far the bag is from free delivery. */
export function FreeShippingBar() {
  const { cart } = useCart();
  const threshold = cart.subtotal + cart.freeShippingRemaining;
  const pct = threshold > 0 ? Math.min(100, (cart.subtotal / threshold) * 100) : 100;
  return (
    <div className={styles.freeShipping}>
      <p>
        {cart.freeShippingRemaining > 0 ? (
          <>
            <span className="tabular">{formatPrice(cart.freeShippingRemaining)}</span> away from free delivery
          </>
        ) : (
          <>You get free delivery</>
        )}
      </p>
      <div className={styles.thread} role="progressbar" aria-label="Progress to free delivery" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CartSummary() {
  const { cart } = useCart();
  return (
    <dl className={styles.summary}>
      <div>
        <dt>Subtotal</dt>
        <dd className="tabular">{formatPrice(cart.subtotal)}</dd>
      </div>
      <div>
        <dt>Delivery</dt>
        <dd className="tabular">{cart.shipping === 0 ? 'Free' : formatPrice(cart.shipping)}</dd>
      </div>
      <div className={styles.total}>
        <dt>Total <span>incl. VAT</span></dt>
        <dd className="tabular">{formatPrice(cart.total)}</dd>
      </div>
    </dl>
  );
}
