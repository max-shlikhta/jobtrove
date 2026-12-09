'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSession } from '@/lib/session';
import { stageTone } from '@/lib/stages';
import { Card, Segmented } from '../ui';
import type { DashboardProps, FunnelPeriod } from './overview.types';

const PERIODS: FunnelPeriod[] = ['week', 'month', 'all'];

// How many applications reached each stage, and the share that went on from the stage before.
export const Funnel = ({ data }: DashboardProps) => {
  const { stages } = useSession();
  const t = useTranslations('funnel');
  const [period, setPeriod] = useState<FunnelPeriod>('month');
  const rows = data.funnels[period];
  const max = Math.max(1, ...rows.map((row) => row.count));

  return (
    <Card
      title={t('title')}
      subtitle={t('subtitle')}
      action={
        <Segmented
          label={t('period')}
          size="sm"
          value={period}
          options={PERIODS.map((id) => ({ id, label: t(`periods.${id}`) }))}
          onChange={(value) => {
            setPeriod(value as FunnelPeriod);
          }}
        />
      }
    >
      {rows.every((row) => row.count === 0) ? (
        <p className="py-6 text-center text-[13.5px] text-muted-foreground">
          {period === 'all' ? t('emptyAll') : t('emptyPeriod')}
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {rows.map((row, index) => {
            const stage = stages.find((item) => item.id === row.stageId);
            const before = index === 0 ? row.count : (rows[index - 1]?.count ?? 0);
            const share = before > 0 ? Math.round((row.count / before) * 100) : 0;
            return (
              <li
                key={row.stageId}
                data-stage={stageTone(stage)}
                className="grid grid-cols-[92px_1fr_28px_40px] items-center gap-3 sm:grid-cols-[110px_1fr_32px_44px]"
              >
                <span className="truncate text-[13px] font-bold text-secondary-foreground">
                  {stage?.name}
                </span>
                <span className="h-[18px] overflow-hidden rounded-[7px] bg-track">
                  <span
                    className="block h-full animate-grow-x rounded-[7px] bg-stage transition-[width] duration-500"
                    style={{
                      // On load the bars grow one after another, top to bottom.
                      animationDelay: `${String(index * 70)}ms`,
                      width: `${String(Math.max(row.count > 0 ? 3 : 0, (row.count / max) * 100))}%`,
                    }}
                  />
                </span>
                <span className="text-right text-[14px] font-extrabold tabular-nums">
                  {row.count}
                </span>
                <span className="text-right text-[12px] font-bold text-muted-foreground tabular-nums">
                  {row.count > 0 ? `${String(share)}%` : '—'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-[12.5px] text-muted-foreground">
        {t('totals', { offers: data.offers, rejections: data.rejections })}
      </p>
    </Card>
  );
};
