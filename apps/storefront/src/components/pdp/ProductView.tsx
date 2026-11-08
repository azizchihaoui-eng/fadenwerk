'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { ProductCard, ProductDetail } from '@fadenwerk/shared';
import { useCart } from '@/components/cart/CartProvider';
import { WishlistButton } from '@/components/product/WishlistButton';
import { ProductVisual } from '@/components/product/ProductVisual';
import { Button, cx, iconButtonClass } from '@/components/ui/Button';
import { Price } from '@/components/ui/Price';
import { BagIcon, CheckIcon, CloseIcon, RulerIcon } from '@/components/ui/icons';
import { MEASURE_TIPS, sizeTableFor } from '@/lib/size-guide';
import styles from './pdp.module.scss';

interface ProductViewProps {
  product: ProductDetail;
  initialColour?: string;
  /** Server-rendered accordions shown under the add-to-bag button. */
  details: ReactNode;
}

function Gallery({ product, colour }: { product: ProductDetail; colour: ProductDetail['colours'][number] }) {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const views = [
    { key: 'front', view: 'front' as const, ground: undefined, label: `${product.name} in ${colour.name}, front view` },
    { key: 'detail', view: 'detail' as const, ground: undefined, label: `${product.name} in ${colour.name}, close-up of the fabric and details` },
    { key: 'styled', view: 'front' as const, ground: colour.hex, label: `${product.name} in ${colour.name} on a matching background` },
  ];

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className={styles.gallery}>
      <ul role="list" ref={track} className={styles.galleryTrack} aria-label={`Images of ${product.name}`}>
        {views.map((v) => (
          <li key={v.key} className={styles.galleryItem} style={v.ground ? { background: `color-mix(in srgb, ${v.ground} 22%, #f2f3f6)` } : undefined}>
            <ProductVisual category={product.category.slug} colour={colour.hex} view={v.view} label={v.label} />
          </li>
        ))}
      </ul>
      <p className={cx(styles.galleryCount, 'tabular')} aria-hidden="true">
        {index + 1} / {views.length}
      </p>
    </div>
  );
}

function SizeGuide({ product }: { product: ProductDetail }) {
  const ref = useRef<HTMLDialogElement>(null);
  const table = sizeTableFor(product.sizeSystem, product.department);
  if (!table || product.sizeSystem === 'one_size') return null;
  const tips = MEASURE_TIPS[product.sizeSystem];
  return (
    <>
      <button type="button" className={styles.linkButton} onClick={() => ref.current?.showModal()} aria-haspopup="dialog">
        <RulerIcon size={16} /> Size guide
      </button>
      <dialog ref={ref} className={styles.sizeGuide} aria-labelledby="size-guide-title" onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
        <div className={styles.sizeGuideInner}>
          <header>
            <h2 id="size-guide-title">Size guide</h2>
            <button type="button" className={iconButtonClass} onClick={() => ref.current?.close()} aria-label="Close size guide">
              <CloseIcon />
            </button>
          </header>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption>{table.caption}</caption>
              <thead>
                <tr>
                  {table.columns.map((c) => (
                    <th key={c} scope="col">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map(([size, ...values]) => (
                  <tr key={size}>
                    <th scope="row">{size}</th>
                    {values.map((v, i) => (
                      <td key={i}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>How to measure</h3>
          <ul className={styles.tips}>
            {tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}

export function ProductView({ product, initialColour, details }: ProductViewProps) {
  const uid = useId();
  const cart = useCart();
  const [colourSlug, setColourSlug] = useState(
    product.colours.some((c) => c.slug === initialColour) ? initialColour! : product.colours[0]!.slug,
  );
  const colour = product.colours.find((c) => c.slug === colourSlug) ?? product.colours[0]!;
  const oneSize = product.sizeSystem === 'one_size';
  const [sizeCode, setSizeCode] = useState<string | null>(oneSize ? colour.sizes[0]?.code ?? null : null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [showSticky, setShowSticky] = useState(false);
  const sizeFieldset = useRef<HTMLFieldSetElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const size = colour.sizes.find((s) => s.code === sizeCode) ?? null;
  const soldOut = size?.stock.level === 'out';
  const allSoldOut = colour.sizes.every((s) => s.stock.level === 'out');

  // Keep the chosen colour in the URL so the link can be shared
  const chooseColour = (slug: string) => {
    setColourSlug(slug);
    setError(null);
    const url = new URL(window.location.href);
    url.searchParams.set('colour', slug);
    window.history.replaceState(null, '', url);
    if (oneSize) setSizeCode(product.colours.find((c) => c.slug === slug)?.sizes[0]?.code ?? null);
  };

  // Mobile: show a sticky add-to-bag bar once the main button has scrolled out of view
  // (A scroll check rather than IntersectionObserver: a fast fling can jump past the button
  // without it ever intersecting, and the observer would then never fire.)
  useEffect(() => {
    let frame = 0;
    const check = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = addButton.current?.getBoundingClientRect();
        setShowSticky(rect ? rect.bottom < 0 : false);
      });
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);

  const addToBag = async () => {
    if (!size) {
      setError('Please choose a size.');
      sizeFieldset.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      sizeFieldset.current?.querySelector('input')?.focus({ preventScroll: true });
      return;
    }
    if (soldOut) return;
    setError(null);
    setAdding(true);
    const outcome = await cart.add(size.sku, 1, `${product.name}, ${colour.name}, size ${size.label}`);
    setAdding(false);
    if (!outcome.ok) setError(outcome.message);
    else {
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    }
  };

  const card: ProductCard = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    department: product.department,
    category: product.category.slug,
    line: product.line.slug,
    price: product.price,
    compareAt: product.compareAt,
    discountPercent: product.discountPercent,
    colours: product.colours.map(({ slug, name, hex }) => ({ slug, name, hex })),
    isNew: product.isNew,
    stock: product.stock,
    image: null,
  };

  const errorId = `${uid}-error`;
  const buttonLabel = allSoldOut ? 'Sold out in this colour' : soldOut ? 'Sold out in this size' : added ? 'Added to bag' : 'Add to bag';

  return (
    <div className={styles.view}>
      <Gallery product={product} colour={colour} />

      <div className={styles.buy}>
        <div className={styles.buyInner}>
          <p className={cx('care-label', styles.care)}>
            {product.line.name} · Made in {product.origin}
          </p>
          <div className={styles.titleBlock}>
            <h1>{product.name}</h1>
            <Price price={product.price} compareAt={product.compareAt} discountPercent={product.discountPercent} size="large" />
            <p className={styles.vat}>Incl. VAT, plus delivery (free from €60)</p>
          </div>

          <fieldset className={styles.field}>
            <legend>
              Colour: <b>{colour.name}</b>
            </legend>
            <div className={styles.swatches}>
              {product.colours.map((c) => (
                <label key={c.slug} className={styles.swatch} title={c.name}>
                  <input
                    type="radio"
                    name={`${uid}-colour`}
                    value={c.slug}
                    checked={c.slug === colour.slug}
                    onChange={() => chooseColour(c.slug)}
                    className="visually-hidden"
                  />
                  <span style={{ background: c.hex }} aria-hidden="true" />
                  <span className="visually-hidden">{c.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {!oneSize ? (
            <fieldset className={styles.field} ref={sizeFieldset} aria-describedby={error ? errorId : undefined}>
              <legend className={styles.sizeLegend}>
                <span>
                  {product.sizeSystem === 'shoes' ? 'Size (EU)' : 'Size'}: <b>{size?.label.replace('EU ', '') ?? 'choose one'}</b>
                </span>
              </legend>
              <div className={styles.sizeGuideSlot}>
                <SizeGuide product={product} />
              </div>
              <div className={styles.sizes}>
                {colour.sizes.map((s) => {
                  const label = s.label.replace('EU ', '');
                  const status = s.stock.level === 'out' ? 'sold out' : s.stock.level === 'low' ? `only ${s.stock.left} left` : 'in stock';
                  return (
                    <label key={s.code} className={cx(styles.size, s.stock.level === 'out' && styles.sizeOut)}>
                      <input
                        type="radio"
                        name={`${uid}-size`}
                        value={s.code}
                        checked={sizeCode === s.code}
                        onChange={() => {
                          setSizeCode(s.code);
                          setError(null);
                        }}
                        className="visually-hidden"
                        aria-label={`${label}, ${status}`}
                      />
                      <span aria-hidden="true">{label}</span>
                      {s.stock.level === 'low' ? <small aria-hidden="true">{s.stock.left} left</small> : null}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          {error ? (
            <p id={errorId} className={styles.error} role="alert">
              {error}
            </p>
          ) : null}

          {size && !soldOut ? (
            <p className={cx(styles.stock, size.stock.level === 'low' && styles.stockLow)}>
              <CheckIcon size={16} />
              {size.stock.level === 'low' ? `Only ${size.stock.left} left in this size.` : 'In stock. Order by 2 pm for dispatch today.'}
            </p>
          ) : soldOut ? (
            <p className={styles.stock}>This size is sold out. Try another size or colour.</p>
          ) : null}

          <div className={styles.actions}>
            <Button ref={addButton} full onClick={addToBag} disabled={adding || soldOut || allSoldOut} aria-describedby={error ? errorId : undefined}>
              {added ? <CheckIcon size={18} /> : <BagIcon size={18} />}
              {adding ? 'Adding…' : buttonLabel}
            </Button>
            <WishlistButton product={card} className={styles.wish} size={22} />
          </div>

          {details}
        </div>
      </div>

      <div className={cx(styles.sticky, showSticky && styles.stickyVisible)} aria-hidden={!showSticky}>
        <div className={styles.stickyText}>
          <span>{product.name}</span>
          <Price price={product.price} compareAt={product.compareAt} />
        </div>
        <Button size="small" onClick={addToBag} disabled={adding || soldOut || allSoldOut} tabIndex={showSticky ? 0 : -1}>
          {size ? (adding ? 'Adding…' : buttonLabel) : 'Choose size'}
        </Button>
      </div>
    </div>
  );
}
