'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useFormat } from '@/lib/format';
import type { VacancySummary } from '@/lib/types';
import { CompanyTile, cx, Sheet, StagePill } from '../ui';
import type { CompareRow, CompareSheetProps } from './vacancies.types';

// The top of the range, when every picked vacancy names its pay in one currency and period.
const bestSalary = (vacancies: VacancySummary[]) => {
  const paid = vacancies.filter((vacancy) => (vacancy.salaryMax ?? vacancy.salaryMin) !== null);
  const kinds = new Set(paid.map((vacancy) => `${vacancy.salaryCurrency}-${vacancy.salaryPeriod}`));

  if (paid.length < 2 || kinds.size !== 1) {
    return null;
  }

  const top = (vacancy: VacancySummary) => vacancy.salaryMax ?? vacancy.salaryMin ?? 0;
  return paid.reduce((best, vacancy) => (top(vacancy) > top(best) ? vacancy : best)).id;
};

// Two to four vacancies side by side: pay, format, stack and where each one stands.
export const CompareSheet = ({ open, vacancies, stages, onClose }: CompareSheetProps) => {
  const t = useTranslations('compare');
  const format = useFormat();
  const rows: CompareRow[] = [
    { label: t('salary'), value: format.salary, best: bestSalary },
    {
      label: t('format'),
      value: (vacancy) =>
        [
          vacancy.workFormat && format.workFormat(vacancy.workFormat),
          vacancy.workFormat !== 'remote' ? vacancy.location : null,
        ]
          .filter(Boolean)
          .join(' · ') || null,
    },
    { label: t('level'), value: (vacancy) => vacancy.seniority },
    { label: t('stack'), value: (vacancy) => vacancy.stack.join(', ') || null },
    { label: t('source'), value: (vacancy) => vacancy.source },
    {
      label: t('priority'),
      value: (vacancy) => (vacancy.priority > 0 ? '★'.repeat(vacancy.priority) : null),
    },
    {
      label: t('applied'),
      value: (vacancy) =>
        vacancy.appliedAt
          ? `${format.day(vacancy.appliedAt)} · ${format.ago(vacancy.appliedAt)}`
          : null,
    },
    {
      label: t('nextStep'),
      value: (vacancy) =>
        [vacancy.nextStep, vacancy.nextStepAt && format.day(vacancy.nextStepAt)]
          .filter(Boolean)
          .join(' · ') || null,
    },
  ];

  return (
    <Sheet open={open} title={t('title')} onClose={onClose} wide>
      <div className="-mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-[520px] table-fixed border-separate border-spacing-0 text-left text-[13.5px]">
          <thead>
            <tr>
              <th className="w-28" />
              {vacancies.map((vacancy) => (
                <th key={vacancy.id} className="px-2 pb-3 align-top font-normal">
                  <Link
                    href={`/vacancies/${vacancy.id}`}
                    className="flex flex-col gap-2 rounded-[14px] p-1 hover:bg-sunken"
                  >
                    <CompanyTile
                      name={vacancy.company?.name ?? vacancy.title}
                      company={vacancy.company}
                      size="sm"
                    />
                    <span className="line-clamp-2 text-[14px] font-extrabold">{vacancy.title}</span>
                    <span className="truncate text-[12.5px] text-muted-foreground">
                      {vacancy.company?.name}
                    </span>
                    <StagePill
                      stage={stages.find((stage) => stage.id === vacancy.stageId)}
                      size="sm"
                      className="self-start"
                    />
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const best = row.best?.(vacancies) ?? null;

              return (
                <tr key={row.label}>
                  <th className="border-t border-divider py-2.5 pr-3 align-top text-[12.5px] font-bold text-muted-foreground">
                    {row.label}
                  </th>
                  {vacancies.map((vacancy) => (
                    <td
                      key={vacancy.id}
                      className="border-t border-divider px-2 py-2.5 align-top font-semibold"
                    >
                      <span
                        className={cx(
                          best === vacancy.id &&
                            'rounded-md bg-success-soft px-1.5 py-0.5 font-extrabold text-success',
                        )}
                      >
                        {row.value(vacancy) ?? <span className="text-muted-foreground">—</span>}
                      </span>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Sheet>
  );
};
