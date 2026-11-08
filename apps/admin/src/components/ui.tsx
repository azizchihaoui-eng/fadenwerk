import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import {
  AlertTriangle,
  Ban,
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock,
  RotateCcw,
  Truck,
  type LucideIcon,
} from 'lucide-react';
import type { OrderStatus, SalesChannel } from '@fadenwerk/shared';
import { CHANNEL_LABEL, STATUS_LABEL } from '@/lib/format';
import styles from './ui.module.scss';

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; size?: 'sm' | 'md' };
export function Button({ variant = 'secondary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cx(styles.button, styles[variant], size === 'sm' && styles.sm, className)} {...props} />;
}

export function Card({ title, action, children, className, id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={cx(styles.card, className)} aria-labelledby={title && id ? id : undefined}>
      {title ? (
        <header className={styles.cardHead}>
          <h2 id={id}>{title}</h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className={styles.pageHead}>
      <div>
        <h1>{title}</h1>
        {description ? <p className={styles.muted}>{description}</p> : null}
      </div>
      {actions ? <div className={styles.pageActions}>{actions}</div> : null}
    </header>
  );
}

const STATUS_ICON: Record<OrderStatus, LucideIcon> = {
  paid: CircleDollarSign,
  packed: Box,
  shipped: Truck,
  delivered: CheckCircle2,
  cancelled: Ban,
  refunded: RotateCcw,
};

/** Icon + text + colour: status is never colour alone. */
export function StatusPill({ status }: { status: OrderStatus }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className={cx(styles.pill, styles[`pill_${status}`])}>
      <Icon size={13} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function LatePill({ label = 'Late' }: { label?: string }) {
  return (
    <span className={cx(styles.pill, styles.pill_late)}>
      <Clock size={13} aria-hidden="true" />
      {label}
    </span>
  );
}

export function ChannelTag({ channel }: { channel: SalesChannel }) {
  return (
    <span className={styles.channel}>
      <i style={{ background: `var(--ch-${channel.replace('_', '-')})` }} aria-hidden="true" />
      {CHANNEL_LABEL[channel]}
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <p className={styles.emptyTitle}>{title}</p>
      {children ? <div className={styles.muted}>{children}</div> : null}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <div className={cx(styles.empty, styles.error)} role="alert">
      <AlertTriangle size={20} aria-hidden="true" />
      <p className={styles.emptyTitle}>This couldn’t be loaded</p>
      <p className={styles.muted}>{message}</p>
      {onRetry ? (
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/** Placeholder rows with the final height, so nothing jumps when data arrives. */
export function SkeletonRows({ rows = 8, height = 44 }: { rows?: number; height?: number }) {
  return (
    <div className={styles.skeletons} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} style={{ height }} />
      ))}
    </div>
  );
}

export function Pagination({ page, pageCount, total, onPage, label = 'results' }: { page: number; pageCount: number; total: number; onPage(p: number): void; label?: string }) {
  return (
    <nav className={styles.pagination} aria-label="Pages">
      <span className={cx(styles.muted, 'tabular')}>
        {total.toLocaleString('en')} {label} · page {page} of {pageCount}
      </span>
      <div>
        <Button size="sm" variant="ghost" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft size={16} aria-hidden="true" /> Previous
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onPage(page + 1)} disabled={page >= pageCount} aria-label="Next page">
          Next <ChevronRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={styles.back}>
      <ChevronLeft size={16} aria-hidden="true" />
      {children}
    </Link>
  );
}

export { styles as uiStyles };
