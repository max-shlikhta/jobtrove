import { stageTone } from '@/lib/stages';
import { cx } from './cx';
import type { StageDotProps, StagePillProps } from './ui.types';

// The stage as a coloured pill with a dot: the same colours on the board, the table and the
// calendar.
export const StagePill = ({ stage, size = 'md', className }: StagePillProps) => (
  <span
    data-stage={stageTone(stage)}
    className={cx(
      'inline-flex shrink-0 items-center gap-1.5 rounded-full bg-stage-soft font-bold whitespace-nowrap text-stage-text',
      size === 'md' ? 'h-6 px-2.5 text-xs' : 'h-[22px] px-2 text-[11.5px]',
      className,
    )}
  >
    <span className="size-1.5 rounded-full bg-stage" />
    {stage?.name ?? '—'}
  </span>
);

export const StageDot = ({ tone, ring = false, className }: StageDotProps) => (
  <span
    aria-hidden="true"
    data-stage={tone}
    className={cx(
      'size-2.5 shrink-0 rounded-full bg-stage',
      ring && 'ring-3 ring-stage-soft',
      className,
    )}
  />
);
