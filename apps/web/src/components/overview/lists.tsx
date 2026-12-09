'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useFormat } from '@/lib/format';
import { useSession } from '@/lib/session';
import { Card, cx, LinkButton, StagePill } from '../ui';
import type { DashboardProps } from './overview.types';

export const UpcomingList = ({ data }: DashboardProps) => {
  const { stages } = useSession();
  const t = useTranslations('upcoming');
  const locale = useLocale();
  const format = useFormat();

  return (
    <Card
      title={t('title')}
      action={
        <LinkButton href="/calendar" size="sm" variant="ghost" className="text-accent-text!">
          {t('calendar')}
        </LinkButton>
      }
    >
      {data.upcoming.length === 0 ? (
        <p className="text-[13.5px] text-muted-foreground">{t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {data.upcoming.slice(0, 5).map((item, index) => {
            const at = item.at ? new Date(item.at) : null;
            return (
              <li key={`${item.vacancyId}-${item.at ?? ''}-${item.what}`}>
                <Link
                  href={`/vacancies/${item.vacancyId}`}
                  className="flex items-center gap-3 rounded-[14px] p-1.5 hover:bg-sunken"
                >
                  <span
                    className={cx(
                      'flex size-11 shrink-0 flex-col items-center justify-center rounded-[12px] leading-none',
                      index === 0 ? 'btn-primary' : 'bg-chip text-foreground',
                    )}
                  >
                    <span className="text-[16px] font-extrabold">
                      {at
                        ? at.toLocaleDateString(locale, {
                            day: 'numeric',
                            timeZone: 'Europe/Kyiv',
                          })
                        : ''}
                    </span>
                    <span className="text-[10px] font-bold uppercase opacity-80">
                      {at
                        ? at
                            .toLocaleDateString(locale, {
                              month: 'short',
                              timeZone: 'Europe/Kyiv',
                            })
                            .replace('.', '')
                        : ''}
                    </span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[13.5px] font-extrabold">
                      {item.what || item.title}
                    </span>
                    <span className="truncate text-[12px] text-muted-foreground">
                      {[at && format.time(at), item.company].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <StagePill
                    stage={stages.find((stage) => stage.id === item.stageId)}
                    size="sm"
                    className="hidden sm:inline-flex"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
};

export const SourcesList = ({ data }: DashboardProps) => {
  const max = Math.max(1, ...data.sources.map((row) => row.applied));
  const t = useTranslations('sources');
  const locale = useLocale();

  return (
    <Card title={t('title')} subtitle={t('subtitle')}>
      {data.sources.length === 0 ? (
        <p className="text-[13.5px] text-muted-foreground">{t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.sources.slice(0, 6).map((row, index) => {
            const share = row.applied > 0 ? Math.round((row.interviews / row.applied) * 100) : 0;
            return (
              <li key={row.source} className="grid grid-cols-[76px_1fr_40px] items-center gap-3">
                <span className="truncate text-[13px] font-extrabold">
                  {row.source || t('noSource')}
                </span>
                <span className="flex flex-col gap-1">
                  <span className="relative h-2 overflow-hidden rounded-full bg-track">
                    <span
                      className="absolute inset-y-0 left-0 animate-grow-x rounded-full bg-primary-2/35"
                      style={{
                        animationDelay: `${String(index * 70)}ms`,
                        width: `${String((row.applied / max) * 100)}%`,
                      }}
                    />
                    <span
                      className="absolute inset-y-0 left-0 animate-grow-x rounded-full bg-primary"
                      style={{
                        animationDelay: `${String(index * 70 + 150)}ms`,
                        width: `${String((row.interviews / max) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="text-[11.5px] text-muted-foreground">
                    {[
                      t('applied', { count: row.applied }),
                      t('interviews', { count: row.interviews }),
                      row.offers > 0 && t('offers', { count: row.offers }),
                      row.responseDays !== null &&
                        t('answerIn', {
                          days: new Intl.NumberFormat(locale, {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          }).format(row.responseDays),
                        }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                <span
                  className={cx(
                    'text-right text-[13px] font-extrabold tabular-nums',
                    share >= 40 ? 'text-success' : 'text-foreground',
                  )}
                >
                  {share}%
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
};
