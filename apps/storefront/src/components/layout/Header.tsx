'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CategoryNode, ShopDepartment } from '@fadenwerk/shared';
import { useAccount } from '@/components/account/AccountProvider';
import { useCart } from '@/components/cart/CartProvider';
import { useWishlist } from '@/components/wishlist/WishlistProvider';
import { cx, iconButtonClass } from '@/components/ui/Button';
import { BagIcon, ChevronDownIcon, HeartIcon, MenuIcon, ReturnIcon, UserIcon } from '@/components/ui/icons';
import { ProductVisual } from '@/components/product/ProductVisual';
import { listingPath } from '@/lib/listing';
import { DEPARTMENT_COOKIE, DEPARTMENTS, isDepartment, LINES } from '@/lib/site';
import { AnnouncementBar } from './AnnouncementBar';
import { DEPARTMENT_EVENT } from './DepartmentHint';
import { MobileMenu } from './MobileMenu';
import { SearchBox } from './SearchBox';
import styles from './header.module.scss';

export type CategoryTree = Record<ShopDepartment, CategoryNode[]>;

const FEATURE_TONES = ['#b7a98f', '#6e7b5c', '#3f4a6b', '#8a5a3b'];

/** Hides the announcement bar and category row while scrolling down; brings them back on scroll up. */
function useCompactOnScroll(disabled: boolean) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (disabled) return;
    let last = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        if (Math.abs(y - last) < 6) return;
        setCompact(y > 200 && y > last);
        last = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [disabled]);
  return compact && !disabled;
}

export function rememberDepartment(dept: ShopDepartment) {
  document.cookie = `${DEPARTMENT_COOKIE}=${dept}; path=/; max-age=31536000; samesite=lax`;
}

const itemCount = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

export function Header({ categories, initialDepartment }: { categories: CategoryTree; initialDepartment: ShopDepartment }) {
  const pathname = usePathname();
  const router = useRouter();
  const firstSegment = pathname.split('/')[1];
  const [department, setDepartment] = useState<ShopDepartment>(isDepartment(firstSegment) ? firstSegment : initialDepartment);
  const [menu, setMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const menuButtons = useRef<Record<string, HTMLButtonElement | null>>({});
  const compact = useCompactOnScroll(menu !== null);
  const { cart, open: openCart } = useCart();
  const wishlist = useWishlist();
  const { user } = useAccount();

  // Follow the department in the URL, and remember it for the home page
  useEffect(() => {
    if (isDepartment(firstSegment)) {
      setDepartment(firstSegment);
      rememberDepartment(firstSegment);
    }
  }, [firstSegment]);

  // Product pages announce their department (see DepartmentHint)
  useEffect(() => {
    const onHint = (e: Event) => {
      const dept = (e as CustomEvent<unknown>).detail;
      if (isDepartment(dept)) setDepartment(dept);
    };
    window.addEventListener(DEPARTMENT_EVENT, onHint);
    return () => window.removeEventListener(DEPARTMENT_EVENT, onHint);
  }, []);

  // Close menus after navigating
  useEffect(() => {
    setMenu(null);
    setMobileOpen(false);
  }, [pathname]);

  const switchDepartment = (next: ShopDepartment) => {
    if (next === department) return;
    setDepartment(next);
    rememberDepartment(next);
    // Stay in the same category when switching, otherwise go to the department's home
    const rest = isDepartment(firstSegment) ? pathname.slice(firstSegment.length + 1) : '';
    router.push(`/${next}${rest}`);
  };

  const closeMenu = useCallback((returnFocus = false) => {
    setMenu((current) => {
      if (returnFocus && current) menuButtons.current[current]?.focus();
      return null;
    });
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeMenu(true);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menu, closeMenu]);

  const hoverOpen = (slug: string) => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setMenu(slug), 120);
  };
  const hoverClose = () => {
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setMenu(null), 200);
  };
  const hoverKeep = () => clearTimeout(hoverTimer.current);

  const tree = categories[department];
  const openGroup = tree.find((g) => g.slug === menu);

  return (
    <>
      <header
        className={cx(styles.header, compact && styles.compact)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setMenu(null);
        }}
      >
        <AnnouncementBar />

        <div className={styles.mainRow}>
          <button
            type="button"
            className={cx(iconButtonClass, styles.burger)}
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-haspopup="dialog"
          >
            <MenuIcon />
          </button>

          <Link href="/" className={styles.wordmark} aria-label="Fadenwerk, home">
            Fadenwerk
          </Link>

          <div className={styles.dept} role="group" aria-label="Department">
            {DEPARTMENTS.map((d) => (
              <button key={d.slug} type="button" aria-pressed={department === d.slug} onClick={() => switchDepartment(d.slug)}>
                {d.label}
              </button>
            ))}
          </div>

          <SearchBox department={department} className={styles.search} />

          <nav className={styles.actions} aria-label="Your account">
            {/* Names come from the visible words plus hidden detail, so voice control ("click Bag") matches what's on screen */}
            <Link href="/account" className={cx(styles.action, styles.accountAction)}>
              <UserIcon size={22} />
              <span className={styles.label}>{user ? user.name.split(' ')[0] : 'Sign in'}</span>
              {user ? <span className="visually-hidden">, your account</span> : null}
            </Link>
            <Link href="/wishlist" className={styles.action}>
              <HeartIcon size={22} />
              <span className={styles.label}>Wishlist</span>
              <span className="visually-hidden">, {itemCount(wishlist.items.length)}</span>
              {wishlist.items.length > 0 ? (
                <span className={cx(styles.badge, styles.badgeQuiet)} aria-hidden="true">
                  {wishlist.items.length}
                </span>
              ) : null}
            </Link>
            {/* A real link to the bag page; a plain click opens the drawer instead */}
            <Link
              href="/cart"
              className={styles.action}
              aria-haspopup="dialog"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                e.preventDefault();
                openCart();
              }}
            >
              <BagIcon size={22} />
              <span className={styles.label}>Bag</span>
              <span className="visually-hidden">, {itemCount(cart.itemCount)}</span>
              {cart.itemCount > 0 ? (
                <span className={styles.badge} aria-hidden="true">
                  {cart.itemCount}
                </span>
              ) : null}
            </Link>
          </nav>
        </div>

        <div className={styles.catWrap} onMouseLeave={hoverClose} onMouseEnter={hoverKeep}>
          <nav className={styles.catRow} aria-label="Categories">
            <ul role="list">
              <li>
                <Link href={`${listingPath(department)}?sort=newest`}>New in</Link>
              </li>
              {tree.map((group) => (
                <li key={group.slug}>
                  <button
                    type="button"
                    ref={(el) => {
                      menuButtons.current[group.slug] = el;
                    }}
                    aria-expanded={menu === group.slug}
                    aria-controls="mega-menu"
                    onClick={() => setMenu((m) => (m === group.slug ? null : group.slug))}
                    onMouseEnter={() => hoverOpen(group.slug)}
                  >
                    {group.name}
                    <ChevronDownIcon size={14} className={styles.chevron} />
                  </button>
                </li>
              ))}
              <li>
                <Link href={`${listingPath(department)}?sort=bestsellers`}>Bestsellers</Link>
              </li>
              <li>
                <Link href={`${listingPath(department)}?q=linen`}>
                  The linen edit <span className={cx('care-label', styles.newLabel)}>New</span>
                </Link>
              </li>
              <li>
                <Link href={`${listingPath(department)}?sale=true`} className={styles.sale}>
                  Sale
                </Link>
              </li>
            </ul>
            <Link href="/help#returns" className={styles.perk}>
              <ReturnIcon size={18} />
              Free returns · 30 days
            </Link>
          </nav>

          <div id="mega-menu" className={styles.mega} hidden={!openGroup}>
            {openGroup ? (
              <div className={cx('container', styles.megaInner)}>
                <div>
                  <p className={styles.megaTitle}>{openGroup.name}</p>
                  <ul role="list">
                    <li>
                      <Link href={listingPath(department, openGroup.slug)} className={styles.megaAll}>
                        All {openGroup.name.toLowerCase()}
                      </Link>
                    </li>
                    {openGroup.children.map((c) => (
                      <li key={c.slug}>
                        <Link href={listingPath(department, c.slug)}>{c.name}</Link>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className={styles.megaTitle}>Shop by</p>
                  <ul role="list">
                    <li>
                      <Link href={`${listingPath(department, openGroup.slug)}?sort=newest`}>New in</Link>
                    </li>
                    <li>
                      <Link href={`${listingPath(department, openGroup.slug)}?sort=bestsellers`}>Bestsellers</Link>
                    </li>
                    <li>
                      <Link href={`${listingPath(department, openGroup.slug)}?sale=true`}>On sale</Link>
                    </li>
                    <li>
                      <Link href={`${listingPath(department, openGroup.slug)}?maxPrice=49`}>Under €50</Link>
                    </li>
                  </ul>
                </div>
                <div>
                  <p className={styles.megaTitle}>Lines</p>
                  <ul role="list">
                    {LINES.map((l) => (
                      <li key={l.slug}>
                        <Link href={`${listingPath(department, openGroup.slug)}?line=${l.slug}`}>
                          {l.name} <span className={styles.muted}>· {l.note}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={styles.megaFeatures}>
                  {openGroup.children.slice(0, 2).map((c, i) => (
                    <Link key={c.slug} href={listingPath(department, c.slug)} className={styles.feature}>
                      <span className={styles.featureMedia}>
                        <ProductVisual category={c.slug} colour={FEATURE_TONES[(i + tree.indexOf(openGroup)) % FEATURE_TONES.length]} />
                      </span>
                      <span className={styles.featureName}>{c.name}</span>
                      <span className={styles.muted}>{c.productCount} styles</span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className={styles.scrim} hidden={!openGroup} onClick={() => setMenu(null)} aria-hidden="true" />

      <MobileMenu
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        department={department}
        onDepartmentChange={switchDepartment}
        tree={tree}
      />
    </>
  );
}
