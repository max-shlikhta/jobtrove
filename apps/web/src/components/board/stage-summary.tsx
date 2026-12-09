'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Icon } from '../icon';
import { cx } from '../ui';
import { useShell } from '../shell/shell-context';
import { useFormat } from '@/lib/format';
import { useSession } from '@/lib/session';
import { isProgressStage, stageTone } from '@/lib/stages';
import type { VacancySummary } from '@/lib/types';

// How many vacancies sit at each stage, as a strip of coloured bars, with the two numbers that
// say how the search goes.
export const StageSummary = ({ vacancies }: { vacancies: VacancySummary[] }) => {
  const { stages } = useSession();
  const { summary } = useShell();
  const columns = stages.filter(isProgressStage);
  const rate = summary?.interviewRate ?? null;
  const response = summary?.averageResponseDays ?? null;
  const t = useTranslations('stageSummary');
  const format = useFormat();
  const bold = (chunks: ReactNode) => <b className="text-foreground">{chunks}</b>;

  return (
    <section
      aria-label={t('label')}
      className="card flex items-center gap-7 rounded-[20px] px-[22px] py-[18px]"
    >
      <div className="flex flex-none flex-col gap-0.5 border-r border-divider pr-[26px]">
        <span className="text-xs font-extrabold tracking-[0.08em] text-muted-foreground uppercase">
          {t('active')}
        </span>
        <span className="text-[34px] leading-none font-extrabold tracking-[-0.04em]">
          {vacancies.length}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 gap-1.5">
        {columns.map((stage) => {
          const count = vacancies.filter((vacancy) => vacancy.stageId === stage.id).length;
          return (
            <a
              key={stage.id}
              href={`#stage-${stage.id}`}
              data-stage={stageTone(stage)}
              className="group flex min-w-0 flex-[1_1_auto] flex-col gap-2"
            >
              <span
                className={cx(
                  'h-2 rounded-full bg-stage shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] transition-opacity group-hover:opacity-80',
                  count === 0 && 'opacity-30',
                )}
              />
              <span className="flex items-baseline gap-1.5 whitespace-nowrap">
                <span className="text-lg font-extrabold tracking-[-0.02em]">{count}</span>
                <span className="truncate text-[12.5px] font-bold text-muted-foreground">
                  {stage.name}
                </span>
              </span>
            </a>
          );
        })}
      </div>
      {(rate !== null || response !== null) && (
        <div className="hidden flex-none flex-col gap-1.5 border-l border-divider pl-[26px] text-[13px] font-semibold text-secondary-foreground xl:flex">
          {rate !== null && (
            <span className="flex items-center gap-2">
              <Icon name="trend" size={15} strokeWidth={2.2} className="text-success" />
              <span>{t.rich('rate', { rate: Math.round(rate * 100), b: bold })}</span>
            </span>
          )}
          {response !== null && (
            <span className="flex items-center gap-2">
              <Icon name="clock" size={15} className="text-muted-foreground" />
              <span>
                {t.rich('response', {
                  days:
                    response < 1 ? t('lessThanDay') : format.days(Math.round(response * 10) / 10),
                  b: bold,
                })}
              </span>
            </span>
          )}
        </div>
      )}
    </section>
  );
};
