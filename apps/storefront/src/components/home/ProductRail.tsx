'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { ProductCard as Card } from '@fadenwerk/shared';
import { ProductCard } from '@/components/product/ProductCard';
import { cx, iconButtonClass } from '@/components/ui/Button';
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';
import styles from './home.module.scss';

/** Horizontal, scroll-snapping row. Prev/next buttons for mouse and keyboard; swipe on touch. */
export function ProductRail({ title, href, linkLabel, products }: { title: string; href: string; linkLabel: string; products: Card[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () =>
      setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const scroll = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: reduce ? 'auto' : 'smooth' });
  };

  const id = title.toLowerCase().replace(/\W+/g, '-');
  return (
    <section className={cx('container', styles.section)} aria-labelledby={id}>
      <div className={styles.sectionHead}>
        <h2 id={id}>{title}</h2>
        <div className={styles.railControls}>
          <Link href={href} className={styles.viewAll}>
            {linkLabel} <ArrowRightIcon size={16} />
          </Link>
          <button type="button" className={cx(iconButtonClass, styles.railButton)} onClick={() => scroll(-1)} disabled={edges.start} aria-label={`Previous ${title}`}>
            <ChevronLeftIcon />
          </button>
          <button type="button" className={cx(iconButtonClass, styles.railButton)} onClick={() => scroll(1)} disabled={edges.end} aria-label={`More ${title}`}>
            <ChevronRightIcon />
          </button>
        </div>
      </div>
      <ul role="list" ref={track} className={styles.rail}>
        {products.map((p) => (
          <li key={p.id}>
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
