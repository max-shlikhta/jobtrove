'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Card } from '../ui';
import type { DashboardProps } from './overview.types';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// "13–19": the days of a week, from Monday.
const weekLabel = (start: string, locale: string) => {
  const from = new Date(start);
  const to = new Date(from.getTime() + WEEK_MS - 1);
  const day = (date: Date) =>
    new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Kyiv', day: 'numeric' }).format(date);
  return `${day(from)}–${day(to)}`;
};

// Applications and interviews per week, side by side.
export const Activity = ({ data }: DashboardProps) => {
  const t = useTranslations('activity');
  const locale = useLocale();
  const max = Math.max(1, ...data.weeks.flatMap((week) => [week.applied, week.interviews]));
  const empty = data.weeks.every((week) => week.applied + week.interviews === 0);

  return (
    <Card
      title={t('title')}
      subtitle={t('weeks', { count: data.weeks.length })}
      action={
        <span className="flex items-center gap-3 text-[12px] font-bold text-secondary-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-primary-2" />
            {t('applications')}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="gold-gradient size-2.5 rounded-[3px]" />
            {t('interviews')}
          </span>
        </span>
      }
    >
      <div
        className="grid h-[190px] items-end gap-1.5 sm:gap-2.5"
        style={{ gridTemplateColumns: `repeat(${String(data.weeks.length)}, minmax(0, 1fr))` }}
        role="img"
        aria-label={data.weeks
          .map(
            (week) =>
              `${weekLabel(week.start, locale)}: ${t('weekSummary', {
                applied: week.applied,
                interviews: week.interviews,
              })}`,
          )
          .join('; ')}
      >
        {data.weeks.map((week, index) => (
          <div key={week.start} className="flex h-full flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end justify-center gap-[3px]">
              <span
                title={t('appliedCount', { count: week.applied })}
                className="w-full max-w-[16px] animate-grow-y rounded-t-[5px] bg-[linear-gradient(180deg,var(--primary-2),var(--primary))]"
                style={{
                  // On load the weeks rise one after another, left to right.
                  animationDelay: `${String(index * 45)}ms`,
                  height: `${String(Math.max(week.applied > 0 ? 4 : 2, (week.applied / max) * 100))}%`,
                }}
              />
              <span
                title={t('interviewsCount', { count: week.interviews })}
                className="w-full max-w-[16px] animate-grow-y rounded-t-[5px] bg-[linear-gradient(180deg,var(--gold-light),var(--gold-deep))]"
                style={{
                  animationDelay: `${String(index * 45 + 60)}ms`,
                  height: `${String(Math.max(week.interviews > 0 ? 4 : 2, (week.interviews / max) * 100))}%`,
                }}
              />
            </div>
            <span
              className={
                index === data.weeks.length - 1
                  ? 'text-[10px] font-extrabold whitespace-nowrap text-foreground sm:text-[11px]'
                  : 'text-[10px] font-semibold whitespace-nowrap text-muted-foreground sm:text-[11px]'
              }
            >
              {weekLabel(week.start, locale)}
            </span>
          </div>
        ))}
      </div>
      {empty && <p className="text-center text-[12.5px] text-muted-foreground">{t('empty')}</p>}
    </Card>
  );
};
