'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Card, cx, Sparkline } from '../ui';
import { Icon } from '../icon';
import type { DashboardProps, KpiProps } from './overview.types';

const Kpi = ({ label, value, icon, tone, values, delta }: KpiProps) => (
  <Card className="gap-3 p-4! lg:p-[18px]!" as="div">
    <div className="flex items-center gap-2.5" data-stage={tone}>
      <span className="flex size-8 items-center justify-center rounded-[10px] bg-stage-soft text-stage-text">
        <Icon name={icon} size={16} />
      </span>
      <span className="text-[13px] font-bold text-secondary-foreground">{label}</span>
    </div>
    <div className="flex items-end justify-between gap-2">
      <div className="flex flex-col gap-1.5">
        <span className="text-[30px] leading-none font-extrabold tracking-[-0.03em] tabular-nums">
          {value}
        </span>
        {delta && (
          <span
            className={cx(
              'self-start rounded-full px-2 py-0.5 text-[11.5px] font-extrabold',
              delta.good === true && 'bg-success-soft text-success',
              delta.good === false && 'bg-danger-soft text-danger',
              delta.good === null && 'bg-chip text-secondary-foreground',
            )}
          >
            {delta.text}
          </span>
        )}
      </div>
      <Sparkline
        values={values}
        color={`var(--stage-${tone})`}
        width={84}
        height={34}
        className="hidden sm:block"
      />
    </div>
  </Card>
);

// The four numbers on top, each with its last eight weeks as a line.
export const Kpis = ({ data }: DashboardProps) => {
  const t = useTranslations('kpis');
  const locale = useLocale();
  const number = (value: number, digits = 0) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  const signed = (value: number, digits = 0) =>
    `${value > 0 ? '+' : value < 0 ? '−' : '±'}${number(Math.abs(value), digits)}`;
  const rate = data.interviewRate === null ? null : Math.round(data.interviewRate * 100);
  const points = (values: (number | null)[]) =>
    values.filter((value): value is number => value !== null);

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      <Kpi
        label={t('active')}
        value={String(data.active)}
        icon="board"
        tone="technical"
        values={data.weeks.map((week) => week.active)}
        delta={
          data.activeDelta === 0
            ? null
            : {
                text: t('perWeek', { delta: signed(data.activeDelta) }),
                good: data.activeDelta > 0,
              }
        }
      />
      <Kpi
        label={t('applied')}
        value={String(data.week.applied)}
        icon="send"
        tone="test"
        values={data.weeks.map((week) => week.applied)}
        delta={{
          text: t('goal', { goal: data.week.goal }),
          good: data.week.applied >= data.week.goal ? true : null,
        }}
      />
      <Kpi
        label={t('interviewRate')}
        value={rate === null ? '—' : `${String(rate)}%`}
        icon="trend"
        tone="offer"
        values={points(data.weeks.map((week) => week.interviewRate))}
        delta={
          data.interviewRateDelta === null || Math.round(data.interviewRateDelta * 100) === 0
            ? null
            : {
                text: t('pointsPerMonth', {
                  delta: signed(Math.round(data.interviewRateDelta * 100)),
                }),
                good: data.interviewRateDelta > 0,
              }
        }
      />
      <Kpi
        label={t('responseDays')}
        value={data.averageResponseDays === null ? '—' : number(data.averageResponseDays, 1)}
        icon="clock"
        tone="screening"
        values={points(data.weeks.map((week) => week.responseDays))}
        delta={
          data.responseDaysDelta === null || Math.abs(data.responseDaysDelta) < 0.05
            ? null
            : {
                // A fraction of a day: «−0,8 дня», "−0.8 days".
                text: t('daysDelta', { delta: signed(data.responseDaysDelta, 1) }),
                good: data.responseDaysDelta < 0,
              }
        }
      />
    </div>
  );
};
