import Link from 'next/link';
import type { ComponentProps } from 'react';
import styles from './button.module.scss';

type Variant = 'primary' | 'secondary' | 'light' | 'ghostLight';

interface Look {
  variant?: Variant;
  size?: 'default' | 'small';
  full?: boolean;
}

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function buttonClass({ variant = 'primary', size = 'default', full = false }: Look = {}, extra?: string) {
  return cx(styles.btn, styles[variant], size === 'small' && styles.small, full && styles.full, extra);
}

export function Button({ variant, size, full, className, type = 'button', ...props }: ComponentProps<'button'> & Look) {
  return <button type={type} className={buttonClass({ variant, size, full }, className)} {...props} />;
}

export function ButtonLink({ variant, size, full, className, ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={buttonClass({ variant, size, full }, className)} {...props} />;
}

export const iconButtonClass = styles.iconButton;
