'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { CategoryNode, ShopDepartment } from '@fadenwerk/shared';
import { cx, iconButtonClass } from '@/components/ui/Button';
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, HeartIcon, HelpIcon, TruckIcon, UserIcon } from '@/components/ui/icons';
import { ProductVisual } from '@/components/product/ProductVisual';
import { listingPath } from '@/lib/listing';
import { DEPARTMENTS } from '@/lib/site';
import { useAccount } from '@/components/account/AccountProvider';
import styles from './header.module.scss';

interface MobileMenuProps {
  open: boolean;
  onClose(): void;
  department: ShopDepartment;
  onDepartmentChange(dept: ShopDepartment): void;
  tree: CategoryNode[];
}

/** Full-height drawer with drill-down levels. Native modal dialog: focus trap and Esc for free. */
export function MobileMenu({ open, onClose, department, onDepartmentChange, tree }: MobileMenuProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [level, setLevel] = useState<string | null>(null);
  const { user } = useAccount();
  const group = tree.find((g) => g.slug === level);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setLevel(null);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={styles.drawer}
      aria-label="Menu"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.drawerInner}>
        <div className={styles.drawerHead}>
          <span className={styles.wordmark}>Fadenwerk</span>
          <button type="button" className={iconButtonClass} onClick={onClose} aria-label="Close menu">
            <CloseIcon />
          </button>
        </div>

        <div className={styles.drawerDept}>
          <div className={styles.dept} role="group" aria-label="Department">
            {DEPARTMENTS.map((d) => (
              <button key={d.slug} type="button" aria-pressed={department === d.slug} onClick={() => onDepartmentChange(d.slug)}>
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {group ? (
          <div className={styles.drawerLevel}>
            <button type="button" className={styles.back} onClick={() => setLevel(null)}>
              <ChevronLeftIcon size={18} /> All categories
            </button>
            <p className={styles.drawerLevelTitle}>{group.name}</p>
            <ul role="list" className={styles.drawerList}>
              <li>
                <Link href={listingPath(department, group.slug)}>All {group.name.toLowerCase()}</Link>
              </li>
              {group.children.map((c) => (
                <li key={c.slug}>
                  <Link href={listingPath(department, c.slug)}>
                    {c.name} <span className={styles.muted}>{c.productCount}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <>
            <ul role="list" className={styles.drawerList}>
              <li>
                <Link href={`${listingPath(department)}?sort=newest`}>New in</Link>
              </li>
              {tree.map((g) => (
                <li key={g.slug}>
                  <button type="button" onClick={() => setLevel(g.slug)}>
                    {g.name}
                    <ChevronRightIcon size={18} />
                  </button>
                </li>
              ))}
              <li>
                <Link href={`${listingPath(department)}?sort=bestsellers`}>Bestsellers</Link>
              </li>
              <li>
                <Link href={`${listingPath(department)}?sale=true`} className={styles.sale}>
                  Sale
                </Link>
              </li>
            </ul>
            <Link href={`${listingPath(department)}?q=linen`} className={styles.drawerPromo}>
              <span className={styles.drawerPromoMedia} style={{ background: '#b7a98f' }}>
                <ProductVisual category="shirts" colour="#e6decf" />
              </span>
              <span className={styles.drawerPromoText}>
                The linen edit
                <small>Light layers for warm days</small>
              </span>
            </Link>
          </>
        )}

        <div className={styles.drawerFoot}>
          <Link href="/account">
            <UserIcon /> {user ? `Your account (${user.name.split(' ')[0]})` : 'Sign in or create account'}
          </Link>
          <Link href="/wishlist">
            <HeartIcon /> Wishlist
          </Link>
          <Link href="/help#delivery">
            <TruckIcon /> Delivery &amp; returns
          </Link>
          <Link href="/help">
            <HelpIcon /> Help &amp; contact
          </Link>
          <p className={cx(styles.muted, styles.demoNote)}>Demo shop: all products and orders are invented.</p>
        </div>
      </div>
    </dialog>
  );
}
