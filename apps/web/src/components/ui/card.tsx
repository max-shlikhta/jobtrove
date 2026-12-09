import { cx } from './cx';
import type { CardProps } from './ui.types';

// A white card with a hairline edge and a soft layered shadow (dark: a raised ink panel).
export const Card = ({
  className,
  children,
  title,
  subtitle,
  action,
  as: Tag = 'section',
}: CardProps) => (
  <Tag className={cx('card flex flex-col gap-4 rounded-[20px] p-5', className)}>
    {(title ?? action) && (
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          {title && <h2 className="text-[16px] font-extrabold tracking-[-0.01em]">{title}</h2>}
          {subtitle && (
            <span className="text-[12.5px] font-semibold text-muted-foreground">{subtitle}</span>
          )}
        </div>
        {action}
      </div>
    )}
    {children}
  </Tag>
);
