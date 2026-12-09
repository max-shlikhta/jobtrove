'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import { useSession } from '@/lib/session';
import type { User } from '@/lib/types';
import { Button, Card, ErrorNote, IconButton } from '../ui';
import { useShell } from '../shell/shell-context';
import type { GoalCardProps, SaveState } from './profile.types';

const MIN = 1;
const MAX = 200;

// The weekly goal: a stepper for the number and this week's days under it.
export const GoalCard = ({ summary }: GoalCardProps) => {
  const { user, setUser } = useSession();
  const { refresh } = useShell();
  const [goal, setGoal] = useState(user.weeklyGoal);
  const [state, setState] = useState<SaveState>('idle');
  const t = useTranslations('goalCard');
  const format = useFormat();
  const { errorMessage } = useLabels();
  const applied = summary?.week.applied ?? 0;
  const share = Math.min(1, applied / Math.max(goal, 1));
  const changed = goal !== user.weeklyGoal;

  const step = (by: number) => {
    setState('idle');
    setGoal((current) => Math.max(MIN, Math.min(MAX, current + by)));
  };

  const save = async () => {
    setState('busy');

    try {
      setUser(await api<User>('/auth/me', { method: 'PATCH', body: { weeklyGoal: goal } }));
      refresh();
      setState('saved');
    } catch (caught) {
      setState({ error: caught });
    }
  };

  return (
    <Card title={t('title')} subtitle={t('subtitle')}>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1 rounded-2xl bg-chip p-1">
          <IconButton
            icon="minus"
            label={t('less')}
            variant="ghost"
            disabled={goal <= MIN}
            onClick={() => {
              step(-1);
            }}
          />
          <span className="min-w-12 text-center text-[26px] font-extrabold tracking-[-0.03em] tabular-nums">
            {goal}
          </span>
          <IconButton
            icon="plus"
            label={t('more')}
            variant="ghost"
            disabled={goal >= MAX}
            onClick={() => {
              step(1);
            }}
          />
        </div>
        <span className="text-[13.5px] leading-snug text-muted-foreground">
          {summary ? t('thisWeek', { applied, goal }) : t('applications', { count: goal })}
        </span>
      </div>
      {summary && (
        <div className="flex flex-col gap-2">
          <div className="h-2 overflow-hidden rounded-full bg-track">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500"
              style={{ width: `${String(Math.round(share * 100))}%` }}
            />
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {format.weekdays().map((day, index) => {
              const count = summary.week.perDay[index] ?? 0;

              return (
                <span key={day} className="flex flex-col items-center gap-1">
                  <span
                    className={
                      count > 0
                        ? 'flex size-7 items-center justify-center rounded-lg bg-accent-soft text-[12px] font-extrabold text-accent-text'
                        : 'flex size-7 items-center justify-center rounded-lg bg-chip text-[12px] font-bold text-muted-foreground'
                    }
                  >
                    {count}
                  </span>
                  <span className="text-[11px] font-semibold text-muted-foreground">{day}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}
      {typeof state === 'object' && <ErrorNote>{errorMessage(state.error)}</ErrorNote>}
      {(changed || state === 'saved') && (
        <div className="flex items-center gap-3">
          {changed && (
            <Button
              variant="primary"
              size="sm"
              icon="check"
              busy={state === 'busy'}
              onClick={() => void save()}
            >
              {t('save')}
            </Button>
          )}
          {state === 'saved' && !changed && (
            <span className="text-sm font-semibold text-success">{t('saved')}</span>
          )}
        </div>
      )}
    </Card>
  );
};
