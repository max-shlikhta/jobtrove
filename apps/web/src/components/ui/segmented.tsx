import { cx } from './cx';
import type { SegmentedProps } from './ui.types';

// A row of choices on a grey track; the picked one is a raised white chip.
export const Segmented = ({
  label,
  value,
  options,
  onChange,
  className,
  size = 'md',
}: SegmentedProps) => (
  <div
    role="radiogroup"
    aria-label={label}
    className={cx(
      'inline-flex max-w-full overflow-x-auto rounded-[13px] bg-track p-1 no-scrollbar',
      className,
    )}
  >
    {options.map((option) => (
      <button
        key={option.id}
        type="button"
        role="radio"
        aria-checked={option.id === value}
        onClick={() => {
          onChange(option.id);
        }}
        className={cx(
          'inline-flex shrink-0 items-center gap-1.5 rounded-[10px] font-bold whitespace-nowrap text-secondary-foreground transition-[background,color] aria-checked:bg-surface aria-checked:text-foreground aria-checked:shadow-segment',
          size === 'md' ? 'h-9 px-3.5 text-[13.5px]' : 'h-8 px-3 text-[13px]',
        )}
      >
        {option.label}
        {option.count !== undefined && (
          <span className="rounded-full bg-chip px-1.5 text-[11.5px] font-extrabold text-muted-foreground">
            {option.count}
          </span>
        )}
      </button>
    ))}
  </div>
);
