'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useLabels } from '@/lib/labels';
import { useSession } from '@/lib/session';
import { stageTone } from '@/lib/stages';
import { Icon } from '../icon';
import { Card, cx, ErrorNote, StageDot, Spinner } from '../ui';
import { useShell } from '../shell/shell-context';
import type { SaveState, StageRowProps } from './profile.types';

// One stage: its name is a field that saves on Enter or when it loses focus. A renamed stage can
// go back to its default name, which then follows the app's language.
const StageRow = ({ stage, count, onSaved }: StageRowProps) => {
  const [name, setName] = useState(stage.name);
  const [state, setState] = useState<SaveState>('idle');
  const t = useTranslations('stagesCard');
  const { errorMessage } = useLabels();

  const send = async (next: string | null) => {
    setState('busy');

    try {
      await api(`/stages/${stage.id}`, { method: 'PATCH', body: { name: next } });
      setState('saved');
      onSaved();
    } catch (caught) {
      setState({ error: caught });
    }
  };

  const save = async () => {
    const next = name.trim();

    if (!next && stage.renamed) {
      await send(null);
      return;
    }

    if (!next || next === stage.name) {
      setName(stage.name);
      return;
    }

    await send(next);
  };

  return (
    <li className="flex flex-col gap-1.5">
      <label className="group flex items-center gap-3 rounded-xl border border-transparent px-2.5 py-1.5 transition-colors focus-within:border-border-input focus-within:bg-surface hover:bg-card-hover">
        <StageDot tone={stageTone(stage)} />
        <input
          value={name}
          maxLength={60}
          aria-label={t('nameOf', { stage: stage.name })}
          onChange={(event) => {
            setState('idle');
            setName(event.target.value);
          }}
          onBlur={() => void save()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur();
            }

            if (event.key === 'Escape') {
              setName(stage.name);
              event.currentTarget.blur();
            }
          }}
          className="min-w-0 flex-1 bg-transparent text-[14.5px] font-bold outline-none"
        />
        {state === 'busy' && <Spinner />}
        {state === 'saved' && <Icon name="check" size={15} className="text-success" />}
        <span
          className={cx(
            'shrink-0 text-[12.5px] font-semibold text-muted-foreground tabular-nums',
            state !== 'idle' && 'hidden',
          )}
        >
          {t('count', { count })}
        </span>
        {stage.renamed && state === 'idle' && (
          <button
            type="button"
            onClick={() => void send(null)}
            title={t('reset')}
            aria-label={t('reset')}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-icon hover:bg-chip"
          >
            <Icon name="refresh" size={14} />
          </button>
        )}
        <Icon
          name="edit"
          size={14}
          className="hidden shrink-0 text-icon opacity-0 transition-opacity group-hover:opacity-100 lg:block"
        />
      </label>
      {typeof state === 'object' && <ErrorNote>{errorMessage(state.error)}</ErrorNote>}
    </li>
  );
};

// The funnel's stages with their names to change; the order and the colours stay.
export const StagesCard = () => {
  const { stages, reloadStages } = useSession();
  const { summary, refresh } = useShell();
  const counts = new Map(summary?.stageCounts.map((row) => [row.stageId, row.count]));
  const t = useTranslations('stagesCard');

  return (
    <Card title={t('title')} subtitle={t('subtitle')}>
      <ul className="-mx-2.5 flex flex-col gap-0.5">
        {stages.map((stage) => (
          <StageRow
            // A new name (another language, a reset) starts the field over.
            key={`${stage.id}-${stage.name}`}
            stage={stage}
            count={counts.get(stage.id) ?? 0}
            onSaved={() => {
              reloadStages();
              refresh();
            }}
          />
        ))}
      </ul>
    </Card>
  );
};
