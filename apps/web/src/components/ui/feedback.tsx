import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Icon } from '../icon';
import { cx } from './cx';
import type { ChipProps, SkeletonProps } from './ui.types';

export const Spinner = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={cx(
      'inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent',
      className,
    )}
  />
);

export const PageSpinner = () => {
  const t = useTranslations('ui');

  return (
    <div
      className="flex min-h-[40vh] items-center justify-center text-muted-foreground"
      role="status"
      aria-label={t('loading')}
    >
      <Spinner className="size-6" />
    </div>
  );
};

export const ErrorNote = ({ children }: { children: ReactNode }) => (
  <p
    role="alert"
    className="flex items-start gap-2.5 rounded-[14px] border border-danger/20 bg-danger-soft px-3.5 py-3 text-[13.5px] font-semibold text-danger"
  >
    <Icon name="alert" size={16} className="mt-0.5" />
    <span>{children}</span>
  </p>
);

const CHIP_TONES = {
  plain: 'bg-chip text-secondary-foreground',
  strong: 'bg-chip text-foreground',
  accent: 'bg-accent-soft text-accent-text',
};

// A small fact on a card: salary, format, a technology.
export const Chip = ({ children, icon, tone = 'plain', className, title }: ChipProps) => (
  <span
    title={title}
    className={cx(
      'inline-flex h-6 max-w-full min-w-0 items-center gap-[5px] rounded-lg px-2 text-xs font-bold whitespace-nowrap',
      CHIP_TONES[tone],
      className,
    )}
  >
    {icon && <Icon name={icon} size={13} strokeWidth={2.2} className="shrink-0" />}
    {/* A long label (several cities) is cut with an ellipsis instead of leaving the card. */}
    <span className="min-w-0 truncate">{children}</span>
  </span>
);

// A grey block in the shape of what is loading.
export const Skeleton = ({ className }: SkeletonProps) => (
  <span aria-hidden="true" className={cx('block animate-shimmer rounded-xl bg-track', className)} />
);

export const SkeletonCard = ({ lines = 3 }: { lines?: number }) => (
  <div className="card flex flex-col gap-3 rounded-[15px] p-3.5" aria-hidden="true">
    <div className="flex items-center gap-3">
      <Skeleton className="size-10 rounded-xl" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-3.5 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
    {Array.from({ length: lines - 1 }, (_, index) => (
      <Skeleton key={index} className="h-3 w-2/3" />
    ))}
  </div>
);
