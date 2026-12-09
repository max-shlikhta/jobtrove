'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { isToday, useFormat } from '@/lib/format';
import { useSession } from '@/lib/session';
import { LinkButton } from '../ui';
import type { DashboardProps } from './overview.types';

const partOfDay = (hour: number) =>
  hour >= 5 && hour < 12
    ? 'morning'
    : hour >= 12 && hour < 18
      ? 'day'
      : hour >= 18 && hour < 23
        ? 'evening'
        : 'night';

const kyivHour = () =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Kyiv',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(new Date()),
  );

// The dark card on top: what is on today, how far the weekly goal is and what waits to be sent.
export const Greeting = ({ data }: DashboardProps) => {
  const { user, stages } = useSession();
  const t = useTranslations('greeting');
  const format = useFormat();
  const [hour] = useState(kyivHour);
  const name = user.name?.split(/\s+/)[0];
  const today = data.upcoming.find((item) => item.at && isToday(item.at));
  const saved = stages.find((stage) => stage.kind === 'open' && stage.position === 0);
  const waiting = data.stageCounts.find((row) => row.stageId === saved?.id)?.count ?? 0;
  const left = data.week.goal - data.week.applied;

  const goal = left > 0 ? t('goalLeft', { count: left }) : t('goalDone');
  const queue = waiting > 0 ? t('queue', { stage: saved?.name ?? '', count: waiting }) : null;
  const sentence = [
    today?.at &&
      (today.company
        ? t('todayAtCompany', {
            what: today.what || today.title,
            company: today.company,
            time: format.time(today.at),
          })
        : t('todayAt', { what: today.what || today.title, time: format.time(today.at) })),
    queue ? t('goalAndQueue', { goal, queue }) : t('goalOnly', { goal }),
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className="ink-card flex flex-col gap-4 rounded-[22px] p-5 lg:flex-row lg:items-center lg:p-6">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h2 className="text-[22px] leading-tight font-extrabold tracking-[-0.02em] lg:text-[24px]">
          {t(`hello.${partOfDay(hour)}`)}
          {name ? `, ${name}` : ''}
        </h2>
        <p className="text-[14px] leading-relaxed text-ink-line">{sentence}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {today && (
          <LinkButton href={`/vacancies/${today.vacancyId}`} variant="ink" icon="book">
            {t('prepare')}
          </LinkButton>
        )}
        {saved && waiting > 0 && (
          <LinkButton href={`/board#stage-${saved.id}`} variant="ink-ghost" iconEnd="arrowRight">
            {t('toStage', { stage: saved.name })}
          </LinkButton>
        )}
      </div>
    </section>
  );
};
