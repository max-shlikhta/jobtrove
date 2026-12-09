'use client';

import { useTranslations } from 'next-intl';
import { Icon } from '../icon';
import { Menu } from '../ui';
import { isProgressStage } from '@/lib/stages';
import type { BulkBarProps } from './vacancies.types';

const action =
  'inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-bold text-white hover:bg-white/12 disabled:opacity-50';

// What to do with the picked rows: move them to a stage, compare them or archive them.
export const BulkBar = ({
  count,
  stages,
  busy,
  onMove,
  onArchive,
  onCompare,
  onClear,
}: BulkBarProps) => {
  const t = useTranslations('bulk');

  return (
    <div
      role="toolbar"
      aria-label={t('label')}
      className="flex animate-appear items-center gap-1 rounded-[13px] bg-ink py-1 pr-1 pl-3 text-white shadow-pop"
    >
      <span className="pr-1 text-[13px] font-extrabold whitespace-nowrap">
        {t('selected', { count })}
      </span>
      <Menu
        label={t('moveLabel')}
        align="end"
        triggerClassName={action}
        trigger={
          <>
            <Icon name="arrowRight" size={15} />
            {t('stage')}
          </>
        }
        items={stages
          .filter((stage) => isProgressStage(stage) || stage.kind === 'rejected')
          .map((stage) => ({ id: stage.id, label: stage.name }))}
        onPick={onMove}
      />
      {onCompare && (
        <button type="button" onClick={onCompare} className={action}>
          <Icon name="filter" size={15} />
          {t('compare')}
        </button>
      )}
      <button type="button" disabled={busy} onClick={onArchive} className={action}>
        <Icon name="archive" size={15} />
        {t('archive')}
      </button>
      <button
        type="button"
        onClick={onClear}
        aria-label={t('clear')}
        className="flex size-9 items-center justify-center rounded-[10px] text-ink-muted hover:bg-white/12 hover:text-white"
      >
        <Icon name="close" size={15} />
      </button>
    </div>
  );
};
