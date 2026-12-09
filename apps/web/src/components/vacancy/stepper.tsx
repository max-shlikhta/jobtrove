'use client';

import { useTranslations } from 'next-intl';
import { Icon } from '../icon';
import { cx } from '../ui';
import { useFormat } from '@/lib/format';
import { stageEvent } from '@/lib/events';
import { isClosedStage, isProgressStage } from '@/lib/stages';
import type { StepperProps } from './vacancy.types';

// The funnel as numbered circles joined by a line: done stages are indigo checks, the current one
// a ring. A step moves the vacancy there; the pencil under it corrects the day it was reached.
export const Stepper = ({ stages, current, events, busy, onMove, onEditDate }: StepperProps) => {
  const steps = stages.filter(isProgressStage);
  const closed = isClosedStage(current);
  const t = useTranslations('stepper');
  const format = useFormat();

  return (
    <ol className="-my-1.5 flex w-full overflow-x-auto py-1.5 no-scrollbar">
      {steps.map((stage, index) => {
        const state = closed
          ? 'idle'
          : current && stage.position < current.position
            ? 'done'
            : stage.id === current?.id
              ? 'current'
              : 'idle';
        const reached = stageEvent(events, stage.id);
        const lineDone = !closed && current && stage.position < current.position;

        return (
          <li
            key={stage.id}
            className="relative flex min-w-[92px] flex-1 flex-col items-center gap-1.5"
            aria-current={state === 'current' ? 'step' : undefined}
          >
            {index > 0 && (
              <span
                aria-hidden="true"
                className={cx(
                  // From circle to circle with a little air at each end, clear of the current
                  // stage's ring (2px offset and 2px ring around its 36px circle).
                  'absolute top-[17px] left-[calc(-50%+26px)] h-0.5 w-[calc(100%-52px)] rounded-full',
                  state === 'done' || state === 'current' ? 'bg-primary' : 'bg-track',
                )}
              />
            )}
            <button
              type="button"
              disabled={busy || stage.id === current?.id}
              onClick={() => {
                onMove(stage);
              }}
              aria-label={t('move', { stage: stage.name })}
              className={cx(
                'relative flex size-9 items-center justify-center rounded-full text-[13px] font-extrabold transition-shadow',
                state === 'done' && 'btn-primary',
                state === 'current' &&
                  'bg-surface text-primary ring-2 ring-primary ring-offset-2 ring-offset-surface',
                state === 'idle' &&
                  'bg-chip text-muted-foreground hover:ring-2 hover:ring-border-strong',
              )}
            >
              {state === 'done' ? (
                <Icon name="check" size={16} strokeWidth={2.8} />
              ) : state === 'current' ? (
                <span className="size-3 rounded-full bg-primary" />
              ) : (
                index + 1
              )}
            </button>
            <span
              className={cx(
                'text-[12.5px] whitespace-nowrap',
                state === 'current'
                  ? 'font-extrabold text-primary'
                  : state === 'done'
                    ? 'font-bold'
                    : 'font-semibold text-muted-foreground',
              )}
            >
              {stage.name}
            </span>
            {reached && (state !== 'idle' || closed) ? (
              <button
                type="button"
                onClick={() => {
                  onEditDate(reached);
                }}
                aria-label={t('editDate', { stage: stage.name })}
                className="-mt-1 inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold text-muted-foreground hover:bg-chip"
              >
                {format.shortDay(reached.occurredAt)}
                <Icon name="edit" size={10} />
              </button>
            ) : (
              <span className="-mt-1 h-6 text-[11.5px] leading-6 text-muted-foreground">
                {lineDone ? t('skipped') : '—'}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
};
