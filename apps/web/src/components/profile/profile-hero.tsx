'use client';

import { useTranslations } from 'next-intl';
import { useFormat } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Avatar } from '../ui';
import type { HeroStat, ProfileHeroProps } from './profile.types';

// The dark card on top: who you are and how the search goes in five numbers.
export const ProfileHero = ({ summary }: ProfileHeroProps) => {
  const { user } = useSession();
  const t = useTranslations('profileHero');
  const format = useFormat();

  // Each label is the word alone, under its number.
  const stats: HeroStat[] = summary
    ? [
        {
          label: t('vacancies', { count: summary.totalVacancies }),
          value: String(summary.totalVacancies),
        },
        { label: t('active', { count: summary.active }), value: String(summary.active) },
        {
          label: t('interviewing', { count: summary.interviewing }),
          value: String(summary.interviewing),
        },
        { label: t('offers', { count: summary.offers }), value: String(summary.offers) },
        { label: t('streak', { count: summary.streak }), value: String(summary.streak) },
      ]
    : [];

  return (
    <section className="ink-card flex flex-col gap-5 rounded-[22px] p-5 lg:flex-row lg:items-center lg:justify-between lg:p-6">
      <div className="flex min-w-0 items-center gap-4">
        <Avatar size="lg" />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[22px] leading-tight font-extrabold tracking-[-0.02em]">
            {user.name ?? user.email}
          </span>
          {user.headline && (
            <span className="truncate text-[14px] font-semibold text-ink-line">
              {user.headline}
            </span>
          )}
          {/* Two lines, so a long address never cuts the date off on a phone. */}
          <span className="truncate text-[13px] text-ink-muted">{user.email}</span>
          <span className="truncate text-[13px] text-ink-muted">
            {user.hasGoogle && 'Google · '}
            {t('since', { day: format.fullDay(user.createdAt) })}
          </span>
        </span>
      </div>
      {stats.length > 0 && (
        <dl className="grid grid-cols-5 gap-1 rounded-2xl bg-white/6 p-1.5 lg:gap-1.5">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-1.5 py-2 lg:min-w-[84px] lg:px-3"
            >
              <dd className="text-[22px] leading-none font-extrabold tracking-[-0.03em] tabular-nums">
                {stat.value}
              </dd>
              <dt className="text-center text-[11px] leading-tight font-semibold text-ink-muted">
                {stat.label}
              </dt>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
};
