'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '../icon';
import { CompanyTile, IconButton, LinkButton } from '../ui';
import { useShell } from '../shell/shell-context';
import { isToday, useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import type { VacancySummary } from '@/lib/types';

const DAY_MS = 24 * 60 * 60 * 1000;
const DISMISSED_KEY = 'jobtrove-claude-seen';

// The newest vacancy Claude or an AI agent added from a link in the last day, until it is opened or hidden.
export const ClaudeBanner = ({ vacancies }: { vacancies: VacancySummary[] }) => {
  // Drawn in the browser only (after the session loads), so localStorage is there.
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISSED_KEY) ?? '');
  const [now] = useState(Date.now);
  const t = useTranslations('banner');
  const format = useFormat();
  const { addedByName } = useLabels();

  const recent = vacancies
    .filter(
      (vacancy) =>
        addedByName(vacancy.addedBy) !== null && now - Date.parse(vacancy.createdAt) < DAY_MS,
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const latest = recent[0];

  if (!latest || dismissed === latest.id) {
    return null;
  }

  const hide = () => {
    localStorage.setItem(DISMISSED_KEY, latest.id);
    setDismissed(latest.id);
  };
  const who = addedByName(latest.addedBy) ?? 'Claude';
  const more = recent.length > 1 ? t('andMore', { count: recent.length - 1 }) : '';
  const salary = latest.salaryMin !== null || latest.salaryMax !== null;
  const stack = latest.stack.length > 0;
  const check =
    salary && stack
      ? t('filledBoth')
      : salary
        ? t('filledSalary')
        : stack
          ? t('filledStack')
          : t('checkDetails');

  return (
    <>
      <section
        aria-label={t('newFrom', { who })}
        className="claude-banner hidden items-center gap-3.5 rounded-2xl py-3 pr-3.5 pl-3 lg:flex"
      >
        <span className="tile-gradient flex size-9 shrink-0 items-center justify-center rounded-[11px] text-white">
          <Icon name="sparkle" size={18} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-px">
          <span className="truncate text-[14px] font-extrabold text-accent-ink">
            {t('added', { who, title: latest.title, company: latest.company?.name ?? '' })}
            {more}
          </span>
          <span className="truncate text-[13px] font-semibold text-accent-ink-2">
            {[
              latest.source && t('from', { source: latest.source }),
              format.recent(latest.createdAt),
            ]
              .filter(Boolean)
              .join(', ')}
            . {check}
          </span>
        </div>
        <LinkButton
          href={`/vacancies/${latest.id}`}
          size="sm"
          iconEnd="arrowRight"
          className="h-[38px] text-accent-ink!"
          onClick={hide}
        >
          {t('view')}
        </LinkButton>
        <IconButton icon="rejected" label={t('hide')} variant="ghost" onClick={hide} />
      </section>
      <Link
        href={`/vacancies/${latest.id}`}
        onClick={hide}
        className="flex items-center gap-2.5 rounded-2xl border border-accent-border bg-accent-soft px-3.5 py-3 lg:hidden"
      >
        <span className="tile-gradient flex size-[30px] shrink-0 items-center justify-center rounded-[9px] text-white">
          <Icon name="sparkle" size={15} />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-accent-ink">
          {t('addedShort', { who, company: latest.company?.name ?? latest.title })}
          {more}, {format.recent(latest.createdAt)}
        </span>
        <Icon name="chevronRight" size={17} className="text-accent" />
      </Link>
    </>
  );
};

// A phone's top card: what is on today, with the time left to it.
export const TodayHero = () => {
  const { summary } = useShell();
  const [now, setNow] = useState(() => new Date());
  const t = useTranslations('today');
  const format = useFormat();

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const next = summary?.upcoming.find(
    (item) => item.at && isToday(item.at) && new Date(item.at) > now,
  );

  if (!next?.at) {
    return null;
  }

  const countdown = format.countdown(next.at, now);

  return (
    <Link
      href={`/vacancies/${next.vacancyId}`}
      className="ink-card flex flex-col gap-3 rounded-[22px] p-4 lg:hidden"
    >
      <span className="flex items-center gap-2">
        <span className="text-[11.5px] font-extrabold tracking-[0.1em] text-[#b9bbf0] uppercase">
          {t('title')}
        </span>
        {countdown && (
          <span className="ml-auto inline-flex h-[26px] items-center gap-[5px] rounded-full bg-[rgb(245_181_61/0.2)] px-[9px] text-xs font-extrabold text-gold-light">
            <Icon name="clock" size={13} strokeWidth={2.2} />
            {countdown}
          </span>
        )}
      </span>
      <span className="flex items-center gap-3">
        <CompanyTile name={next.company} size="lg" />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[17px] font-extrabold tracking-[-0.02em]">
            {t('whatAt', { what: next.what || next.title, time: format.time(next.at) })}
          </span>
          <span className="truncate text-[13px] font-semibold text-[#d3d4f5]">
            {next.company} · {next.title}
          </span>
        </span>
      </span>
    </Link>
  );
};

// The weekly goal under a phone's list.
export const WeeklyGoalBar = () => {
  const { summary } = useShell();
  const t = useTranslations('goal');

  if (!summary) {
    return null;
  }

  const { applied, goal } = summary.week;

  return (
    <Link
      href="/"
      className="card flex items-center gap-3 rounded-2xl px-3.5 py-3"
      aria-label={`${t('title')}: ${t('progress', { applied, goal })}`}
    >
      <span className="text-[13px] font-extrabold whitespace-nowrap">{t('title')}</span>
      <span className="h-2 flex-1 rounded-full bg-track">
        <span
          className="gold-gradient block h-2 rounded-full"
          style={{ width: `${String(Math.min(100, (applied / Math.max(1, goal)) * 100))}%` }}
        />
      </span>
      <span className="text-[13px] font-extrabold whitespace-nowrap">
        {t('short', { applied, goal })}
      </span>
      <Icon name="flame" size={16} className="text-gold-deep" />
    </Link>
  );
};
