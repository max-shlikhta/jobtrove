import { Icon } from '../icon';
import { cx } from './cx';
import type { EmptyStateProps } from './ui.types';

// What a section says when there is nothing in it yet, and what to do about it.
export const EmptyState = ({ icon, title, children, action, compact = false }: EmptyStateProps) => (
  <div
    className={cx(
      'flex flex-col items-center gap-3 text-center',
      compact ? 'px-4 py-8' : 'rounded-[24px] border border-dashed border-border-strong px-6 py-14',
    )}
  >
    <span className="tile-gradient flex size-12 items-center justify-center rounded-[15px] text-white">
      <Icon name={icon} size={22} />
    </span>
    <h2 className={cx('font-extrabold tracking-[-0.01em]', compact ? 'text-[15px]' : 'text-xl')}>
      {title}
    </h2>
    {children && (
      <p className="max-w-md text-[14px] leading-relaxed text-muted-foreground">{children}</p>
    )}
    {action}
  </div>
);
