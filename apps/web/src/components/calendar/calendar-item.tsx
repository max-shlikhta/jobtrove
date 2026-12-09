'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { kyivTimeKey, useFormat } from '@/lib/format';
import { useSession } from '@/lib/session';
import { stageTone } from '@/lib/stages';
import type { CalendarItem } from '@/lib/types';
import { CompanyTile, cx, StagePill } from '../ui';

// A step due by the end of a day (a test task) has no time of its own.
const isDeadline = (item: CalendarItem) =>
  item.kind === 'next_step' && kyivTimeKey(item.at) === '23:59';

export const useTone = () => {
  const { stages } = useSession();
  return (item: CalendarItem) => stageTone(stages.find((stage) => stage.id === item.stageId));
};

export const CalendarChip = ({ item }: { item: CalendarItem }) => {
  const tone = useTone();
  const t = useTranslations('calendarItem');
  const format = useFormat();
  // A short name for the chip in a month cell: the time, or what the day is about.
  const label =
    item.kind === 'applied'
      ? t('applied')
      : item.type === 'offer'
        ? t('offer')
        : isDeadline(item)
          ? t('deadline')
          : format.time(item.at);

  return (
    <Link
      href={`/vacancies/${item.vacancyId}`}
      data-stage={tone(item)}
      title={`${item.title} · ${item.company || item.vacancyTitle}`}
      className="flex min-w-0 flex-col rounded-[8px] border-l-[3px] border-stage bg-stage-soft px-1.5 py-1 text-[11.5px] leading-tight text-stage-text hover:brightness-95"
    >
      <span className="truncate font-extrabold">{label}</span>
      <span className="truncate font-semibold opacity-85">{item.company || item.vacancyTitle}</span>
    </Link>
  );
};

// A row in the side panel and the list: the time, the vacancy's tile, what it is and its stage.
export const CalendarRow = ({
  item,
  highlight = false,
}: {
  item: CalendarItem;
  highlight?: boolean;
}) => {
  const { stages } = useSession();
  const stage = stages.find((entry) => entry.id === item.stageId);
  const deadline = isDeadline(item);
  const t = useTranslations('calendarItem');
  const format = useFormat();

  return (
    <Link
      href={`/vacancies/${item.vacancyId}`}
      className={cx(
        'flex items-start gap-3 rounded-[16px] border p-3 transition-[border-color]',
        highlight
          ? 'border-accent-border bg-accent-soft hover:border-primary-2'
          : 'border-border bg-surface hover:border-border-strong',
      )}
    >
      <span className="flex w-12 shrink-0 flex-col pt-0.5">
        <span className="text-[16px] font-extrabold tabular-nums">{format.time(item.at)}</span>
        <span className="text-[11.5px] font-semibold text-muted-foreground">
          {deadline
            ? t('deadlineShort')
            : item.durationMinutes
              ? t('minutes', { minutes: item.durationMinutes })
              : ''}
        </span>
      </span>
      <CompanyTile name={item.company || item.vacancyTitle} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-[13.5px] font-extrabold">{item.title}</span>
        <span className="truncate text-[12px] text-muted-foreground">
          {[item.company || item.vacancyTitle, item.participants].filter(Boolean).join(' · ')}
        </span>
        <StagePill stage={stage} size="sm" className="self-start" />
      </span>
    </Link>
  );
};
