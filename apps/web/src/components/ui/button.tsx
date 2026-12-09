'use client';

import Link from 'next/link';
import { Icon } from '../icon';
import { cx } from './cx';
import { Spinner } from './feedback';
import type { ButtonProps, ButtonVariant, IconButtonProps, LinkButtonProps } from './ui.types';

// Every tap target is 44 px high or more (sm buttons sit inside larger rows or toolbars).
const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'btn-primary font-extrabold',
  secondary: 'btn-secondary font-bold',
  ghost: 'font-bold text-foreground not-disabled:hover:bg-chip',
  danger: 'btn-secondary font-bold text-danger! not-disabled:hover:bg-danger-soft',
  ink: 'bg-white font-extrabold text-[#16162a] shadow-[0_1px_2px_rgb(0_0_0/0.2)] not-disabled:hover:bg-[#ecebff]',
  'ink-ghost':
    'border border-white/15 bg-white/8 font-bold text-white not-disabled:hover:bg-white/14',
};

const SIZES = {
  md: 'h-11 gap-2 rounded-[13px] px-4 text-[14.5px]',
  sm: 'h-9 gap-1.5 rounded-[11px] px-3 text-[13.5px]',
};

const base =
  'inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-[background,border-color,box-shadow,opacity] disabled:opacity-55';

export const Button = ({
  variant = 'secondary',
  size = 'md',
  icon,
  iconEnd,
  busy = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) => (
  <button
    type="button"
    {...props}
    disabled={Boolean(disabled) || busy}
    aria-busy={busy || undefined}
    className={cx(base, SIZES[size], VARIANTS[variant], className)}
  >
    {busy ? <Spinner /> : icon && <Icon name={icon} size={size === 'md' ? 17 : 15} />}
    {children}
    {iconEnd && <Icon name={iconEnd} size={size === 'md' ? 16 : 14} />}
  </button>
);

export const LinkButton = ({
  href,
  variant = 'secondary',
  size = 'md',
  icon,
  iconEnd,
  external = false,
  className,
  children,
  ...props
}: LinkButtonProps) => {
  const classes = cx(base, SIZES[size], VARIANTS[variant], className);
  const content = (
    <>
      {icon && <Icon name={icon} size={size === 'md' ? 17 : 15} />}
      {children}
      {iconEnd && <Icon name={iconEnd} size={size === 'md' ? 16 : 14} />}
    </>
  );

  return external ? (
    <a href={href} target="_blank" rel="noreferrer" {...props} className={classes}>
      {content}
    </a>
  ) : (
    <Link href={href} {...props} className={classes}>
      {content}
    </Link>
  );
};

export const IconButton = ({
  icon,
  label,
  variant = 'secondary',
  size = 'md',
  badge = false,
  className,
  ...props
}: IconButtonProps) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    {...props}
    className={cx(
      'relative inline-flex shrink-0 items-center justify-center transition-[background,border-color] disabled:opacity-50',
      size === 'md' ? 'size-11 rounded-[13px]' : 'size-9 rounded-[10px]',
      variant === 'secondary' && 'btn-secondary text-icon',
      variant === 'ghost' && 'text-muted-foreground not-disabled:hover:bg-chip',
      variant === 'ink' && 'border border-white/10 bg-white/8 text-white hover:bg-white/14',
      className,
    )}
  >
    <Icon name={icon} size={size === 'md' ? 18 : 16} />
    {badge && (
      <span className="absolute top-2.5 right-[11px] size-2 rounded-full bg-gold-deep ring-2 ring-surface" />
    )}
  </button>
);
