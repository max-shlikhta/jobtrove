'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useCallback } from 'react';
import { daysFromToday, daysSince, useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import { Icon } from './icon';
import { Chip, CompanyTile, cx } from './ui';
import type { CardStatus, VacancyCardProps } from './vacancy-card.types';

const SILENT_DAYS = 7;

// The one line that says what is next, coloured by how much it needs attention:
// `const cardStatus = useCardStatus()`.
export const useCardStatus = () => {
  const t = useTranslations('card');
  const format = useFormat();
  const { addedByName } = useLabels();

  return useCallback(
    ({ vacancy, stage }: Pick<VacancyCardProps, 'vacancy' | 'stage'>): CardStatus => {
      if (vacancy.nextStepAt) {
        const at = new Date(vacancy.nextStepAt);
        const diff = daysFromToday(at);
        const prefix = (text: string) =>
          vacancy.nextStep ? t('stepWhen', { step: vacancy.nextStep, when: text }) : text;

        if (at < new Date()) {
          return {
            text: prefix(t('overdue', { when: format.when(at) })),
            tone: 'warn',
            icon: 'alert',
          };
        }

        return {
          text: prefix(
            diff === 0
              ? t('todayAt', { time: format.time(at) })
              : diff === 1
                ? t('tomorrowAt', { time: format.time(at) })
                : format.when(at),
          ),
          tone: diff <= 1 ? 'accent' : 'plain',
          icon: 'calendar',
        };
      }

      if (stage?.kind === 'offer') {
        return { text: vacancy.nextStep ?? t('offer'), tone: 'success', icon: 'gift' };
      }

      if (stage?.key === 'applied' && daysSince(vacancy.stageChangedAt) >= SILENT_DAYS) {
        return {
          text: t('silent', { days: format.days(daysSince(vacancy.stageChangedAt)) }),
          tone: 'warn',
          icon: 'alert',
        };
      }

      const addedBy = addedByName(vacancy.addedBy);

      if (addedBy && stage?.position === 0 && daysSince(vacancy.createdAt) < 2) {
        return {
          text: t('addedBy', { who: addedBy, when: format.recent(vacancy.createdAt) }),
          tone: 'accent',
          icon: 'sparkle',
        };
      }

      if (vacancy.nextStep) {
        return { text: vacancy.nextStep, tone: 'plain', icon: 'clock' };
      }

      return {
        text:
          stage?.position === 0
            ? t('saved', { ago: format.ago(vacancy.savedAt) })
            : stage?.key === 'applied' && vacancy.appliedAt
              ? t('applied', { ago: format.ago(vacancy.appliedAt) })
              : t('stageChanged', { ago: format.ago(vacancy.stageChangedAt) }),
        tone: 'plain',
        icon: 'clock',
      };
    },
    [t, format, addedByName],
  );
};

const BOXES = {
  accent: 'bg-accent-soft text-accent-text',
  warn: 'bg-warning-soft text-gold-text',
  success: 'bg-success-soft text-success',
};

const ROW_TONES = {
  plain: 'text-muted-foreground',
  accent: 'text-accent-text',
  warn: 'text-gold-text',
  success: 'text-success',
};

const placeOf = (
  vacancy: VacancyCardProps['vacancy'],
  workFormat: ReturnType<typeof useFormat>['workFormat'],
) => {
  if (vacancy.workFormat === 'remote') {
    return { icon: 'globe' as const, text: workFormat('remote') };
  }

  const format = vacancy.workFormat ? workFormat(vacancy.workFormat).toLowerCase() : null;
  const text = [vacancy.location, format].filter(Boolean).join(', ');
  return text ? { icon: 'pin' as const, text: text.replace(/^./, (c) => c.toUpperCase()) } : null;
};

// A vacancy on the board (a card dragged between stages) or in a phone's list (a row).
export const VacancyCard = ({
  vacancy,
  stage,
  layout = 'board',
  draggable = false,
  onDragStart,
  onDragEnd,
  dragged = false,
}: VacancyCardProps) => {
  const format = useFormat();
  const cardStatus = useCardStatus();
  const salary = format.salary(vacancy);
  const place = placeOf(vacancy, format.workFormat);
  const status = cardStatus({ vacancy, stage });
  const company = vacancy.company?.name ?? '';

  if (layout === 'row') {
    return (
      <Link
        href={`/vacancies/${vacancy.id}`}
        className="card card-link flex items-center gap-3 rounded-[18px] p-3.5"
      >
        <CompanyTile name={company} company={vacancy.company} size="lg" />
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="truncate text-[15px] font-extrabold tracking-[-0.01em]">
            {vacancy.title}
          </span>
          <span className="truncate text-[13px] font-semibold text-muted-foreground">
            {[company, salary].filter(Boolean).join(' · ')}
          </span>
          <span
            className={cx(
              'flex items-center gap-1.5 text-[12.5px] font-bold',
              ROW_TONES[status.tone],
            )}
          >
            <Icon name={status.icon} size={14} strokeWidth={2.2} />
            <span className="truncate">{status.text}</span>
          </span>
        </span>
        <Icon name="chevronRight" size={18} className="text-muted-foreground" />
      </Link>
    );
  }

  return (
    <Link
      href={`/vacancies/${vacancy.id}`}
      draggable={draggable}
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', vacancy.id);
        event.dataTransfer.effectAllowed = 'move';
        onDragStart?.(vacancy.id);
      }}
      onDragEnd={onDragEnd}
      data-card={vacancy.id}
      className={cx(
        'card card-link flex flex-col gap-3 rounded-[15px] p-[13px] transition-opacity',
        dragged && 'opacity-40',
      )}
    >
      <span className="flex items-start gap-[11px]">
        <CompanyTile name={company} company={vacancy.company} />
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="text-[14.5px] leading-[1.3] font-extrabold tracking-[-0.01em] wrap-anywhere">
            {vacancy.title}
          </span>
          <span className="truncate text-[12.5px] font-semibold text-muted-foreground">
            {[company, vacancy.source].filter(Boolean).join(' · ')}
          </span>
        </span>
      </span>
      {(salary ?? place) && (
        <span className="flex min-w-0 flex-wrap gap-1.5">
          {salary && (
            <Chip icon="money" tone="strong">
              {salary}
            </Chip>
          )}
          {place && (
            <Chip icon={place.icon} title={place.text}>
              {place.text}
            </Chip>
          )}
        </span>
      )}
      {status.tone === 'plain' ? (
        <span className="flex items-center gap-[7px] text-[12.5px] font-semibold text-muted-foreground">
          <Icon name={status.icon} size={14} className="shrink-0" />
          <span className="min-w-0 wrap-anywhere">{status.text}</span>
        </span>
      ) : (
        <span
          className={cx(
            'flex items-center gap-[7px] rounded-[10px] px-2.5 py-[7px] text-[12.5px] font-bold',
            BOXES[status.tone],
          )}
        >
          <Icon name={status.icon} size={14} strokeWidth={2.2} className="shrink-0" />
          <span className="min-w-0 wrap-anywhere">{status.text}</span>
        </span>
      )}
    </Link>
  );
};
