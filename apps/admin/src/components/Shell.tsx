import { Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Layers, LayoutGrid, LogOut, Menu, MessageSquare, Monitor, Moon, Package, RotateCcw, ScrollText, Search, Sun, Truck, Users, UsersRound, X, type LucideIcon } from 'lucide-react';
import type { Permission } from '@fadenwerk/shared';
import { useChatLive, useUnreadChats } from '@/lib/chat';
import { ROLE_LABEL, useCan, useSignOut, useStaff } from '@/lib/staff';
import { useTheme, type Theme } from '@/lib/theme';
import { cx, SkeletonRows } from './ui';
import styles from './shell.module.scss';

const NAV: Array<{ to: string; label: string; icon: LucideIcon; permission: Permission; end?: boolean }> = [
  { to: '/', label: 'Overview', icon: LayoutGrid, permission: 'overview.view', end: true },
  { to: '/orders', label: 'Orders', icon: Package, permission: 'orders.view' },
  { to: '/deliveries', label: 'Deliveries', icon: Truck, permission: 'deliveries.view' },
  { to: '/returns', label: 'Returns', icon: RotateCcw, permission: 'returns.view' },
  { to: '/chat', label: 'Chat', icon: MessageSquare, permission: 'chat.view' },
  { to: '/inventory', label: 'Inventory', icon: Layers, permission: 'inventory.view' },
  { to: '/customers', label: 'Customers', icon: Users, permission: 'customers.view' },
  { to: '/team', label: 'Team', icon: UsersRound, permission: 'team.view' },
  { to: '/audit', label: 'Audit log', icon: ScrollText, permission: 'audit.view' },
];

const THEMES: Array<{ value: Theme; label: string; icon: LucideIcon }> = [
  { value: 'system', label: 'System theme', icon: Monitor },
  { value: 'light', label: 'Light theme', icon: Sun },
  { value: 'dark', label: 'Dark theme', icon: Moon },
];

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const can = useCan();
  const { data: unread = 0 } = useUnreadChats();
  return (
    <nav aria-label="Back office" className={styles.nav}>
      <ul>
        {NAV.filter((item) => can(item.permission)).map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end} className={({ isActive }) => cx(styles.navLink, isActive && styles.active)} onClick={onNavigate}>
              <item.icon size={18} aria-hidden="true" />
              <span>{item.label}</span>
              {item.to === '/chat' && unread > 0 ? (
                <>
                  <span className={styles.badge} aria-hidden="true">
                    {unread}
                  </span>
                  <span className="visually-hidden">, {unread} unread</span>
                </>
              ) : null}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Jump straight to an order by number; anything else searches orders by name or e-mail. */
function GlobalSearch() {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = value.trim();
    if (!q) return;
    if (/^fw-?\d{5,}$/i.test(q)) navigate(`/orders/${q.toUpperCase().replace(/^FW-?/, 'FW-')}`);
    else navigate(`/orders?q=${encodeURIComponent(q)}`);
    setValue('');
  };
  return (
    <form role="search" onSubmit={submit} className={styles.search}>
      <label htmlFor="global-search" className="visually-hidden">
        Find an order
      </label>
      <Search size={16} aria-hidden="true" />
      <input id="global-search" type="search" placeholder="Order number, name or e-mail" value={value} onChange={(e) => setValue(e.target.value)} />
    </form>
  );
}

export function Shell() {
  const { data: staff } = useStaff();
  const signOut = useSignOut();
  const [theme, setTheme] = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  const main = useRef<HTMLElement>(null);
  useChatLive();
  const { data: unread = 0 } = useUnreadChats();

  // Unread chats show in the tab title too, for staff working in another tab
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, '');
    document.title = unread > 0 ? `(${unread}) ${base}` : base;
  }, [unread]);

  useEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (menuOpen && !dialog.open) dialog.showModal();
    if (!menuOpen && dialog.open) dialog.close();
  }, [menuOpen]);

  // New page: move focus to the main area so screen readers start at the content
  useEffect(() => {
    main.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  const current = THEMES.find((t) => t.value === theme)!;
  const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length]!;

  return (
    <div className={styles.shell}>
      <a href="#main" className={styles.skip}>
        Skip to content
      </a>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.wordmark}>Fadenwerk</span>
          <span className={styles.office}>Office</span>
        </div>
        <Nav />
      </aside>

      <dialog ref={drawer} className={styles.drawer} aria-label="Menu" onClose={() => setMenuOpen(false)}>
        <div className={styles.drawerHead}>
          <span className={styles.wordmark}>Fadenwerk</span>
          <button type="button" className={styles.iconButton} onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <Nav onNavigate={() => setMenuOpen(false)} />
      </dialog>

      <div className={styles.body}>
        <header className={styles.topbar}>
          <button type="button" className={cx(styles.iconButton, styles.burger)} onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <GlobalSearch />
          <div className={styles.topRight}>
            <span className={cx('care-label', styles.demo)} title="All numbers come from generated demo data">
              Demo data
            </span>
            {staff?.role === 'viewer' ? (
              <span className={cx('care-label', styles.demo)} title="You can look at everything; changes are switched off for this account">
                Read only
              </span>
            ) : null}
            <button type="button" className={styles.iconButton} onClick={() => setTheme(next.value)} aria-label={`${current.label}. Switch to ${next.label.toLowerCase()}`}>
              <current.icon size={18} />
            </button>
            {staff ? (
              <div className={styles.user}>
                <span className={styles.userText}>
                  <b>{staff.name}</b>
                  <span className={styles.role}>{ROLE_LABEL[staff.role]}</span>
                </span>
                <button type="button" className={styles.iconButton} onClick={() => signOut.mutate()} aria-label="Sign out">
                  <LogOut size={18} />
                </button>
              </div>
            ) : null}
          </div>
        </header>
        <main id="main" ref={main} tabIndex={-1} className={styles.main}>
          <Suspense fallback={<SkeletonRows rows={6} height={60} />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
