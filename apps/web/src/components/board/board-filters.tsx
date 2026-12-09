'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { Button, Segmented, Select } from '../ui';
import { daysSince, useFormat } from '@/lib/format';
import type { VacancySummary } from '@/lib/types';
import type { BoardFilterState, BoardFiltersValue, MoreFiltersProps } from './board.types';

export const SALARY_STEPS = [2000, 3000, 4000, 5000, 6000];
const SALARY_TO_STEPS = [3000, 4000, 5000, 6000, 8000];
const ADDED_DAYS = [7, 30, 90];
const QUIET_DAYS = [7, 14, 30];

const NO_FILTERS: BoardFilterState = {
  format: 'all',
  source: 'all',
  salary: 0,
  salaryTo: 0,
  seniority: 'all',
  added: 0,
  quiet: 0,
};

const inUsdMonth = (vacancy: VacancySummary) =>
  vacancy.salaryCurrency === 'USD' && (vacancy.salaryPeriod ?? 'month') === 'month';

// The best a vacancy offers per month in dollars; unknown for other currencies and periods.
const monthlyUsd = (vacancy: VacancySummary) =>
  inUsdMonth(vacancy) ? (vacancy.salaryMax ?? vacancy.salaryMin) : null;

// The least it offers, for «до»: a range that starts within the limit fits.
const monthlyUsdFloor = (vacancy: VacancySummary) =>
  inUsdMonth(vacancy) ? (vacancy.salaryMin ?? vacancy.salaryMax) : null;

export const useBoardFilters = (): BoardFiltersValue => {
  const [state, setState] = useState<BoardFilterState>(NO_FILTERS);

  return useMemo(
    () => ({
      ...state,
      set: (patch) => {
        setState((current) => ({ ...current, ...patch }));
      },
      count: (Object.keys(NO_FILTERS) as (keyof BoardFilterState)[]).filter(
        (key) => state[key] !== NO_FILTERS[key],
      ).length,
      reset: () => {
        setState(NO_FILTERS);
      },
      matches: (vacancy) => {
        const pay = monthlyUsd(vacancy);
        const floor = monthlyUsdFloor(vacancy);
        return (
          (state.format === 'all' || vacancy.workFormat === state.format) &&
          (state.source === 'all' || (vacancy.source ?? '') === state.source) &&
          (state.salary === 0 || (pay !== null && pay >= state.salary)) &&
          (state.salaryTo === 0 || (floor !== null && floor <= state.salaryTo)) &&
          (state.seniority === 'all' || (vacancy.seniority ?? '') === state.seniority) &&
          (state.added === 0 || daysSince(vacancy.savedAt) <= state.added) &&
          (state.quiet === 0 || daysSince(vacancy.stageChangedAt) >= state.quiet)
        );
      },
    }),
    [state],
  );
};

// What the table and the board filter by besides format, source and «зарплата від»: the upper
// bound of pay, the level, when it was saved and how long it has stood still.
export const MoreFilters = ({ filters, vacancies }: MoreFiltersProps) => {
  const levels = [
    ...new Set(vacancies.map((vacancy) => vacancy.seniority).filter((level) => level !== null)),
  ].sort();
  const t = useTranslations('filters');
  const format = useFormat();

  return (
    <>
      <Select
        label={t('salaryTo')}
        icon="money"
        value={String(filters.salaryTo)}
        display={
          filters.salaryTo === 0
            ? t('salaryTo')
            : t('upTo', { amount: format.usd(filters.salaryTo) })
        }
        onChange={(id) => {
          filters.set({ salaryTo: Number(id) });
        }}
        options={[
          { id: '0', label: t('noLimit') },
          ...SALARY_TO_STEPS.map((step) => ({
            id: String(step),
            label: t('upTo', { amount: format.usd(step) }),
          })),
        ]}
      />
      {levels.length > 0 && (
        <Select
          label={t('level')}
          icon="star"
          value={filters.seniority}
          display={filters.seniority === 'all' ? t('level') : filters.seniority}
          onChange={(id) => {
            filters.set({ seniority: id });
          }}
          options={[
            { id: 'all', label: t('anyLevel') },
            ...levels.map((level) => ({ id: level, label: level })),
          ]}
        />
      )}
      <Select
        label={t('added')}
        icon="calendar"
        value={String(filters.added)}
        display={filters.added === 0 ? t('added') : t('addedWithin', { count: filters.added })}
        onChange={(id) => {
          filters.set({ added: Number(id) });
        }}
        options={[
          { id: '0', label: t('anyTime') },
          ...ADDED_DAYS.map((days) => ({ id: String(days), label: t('within', { count: days }) })),
        ]}
      />
      <Select
        label={t('quiet')}
        icon="clock"
        value={String(filters.quiet)}
        display={filters.quiet === 0 ? t('quiet') : t('quietFor', { count: filters.quiet })}
        onChange={(id) => {
          filters.set({ quiet: Number(id) });
        }}
        options={[
          { id: '0', label: t('anyQuiet') },
          ...QUIET_DAYS.map((days) => ({
            id: String(days),
            label: t('stageUnchanged', { count: days }),
          })),
        ]}
      />
      {filters.count > 0 && (
        <Button variant="ghost" size="sm" icon="close" onClick={filters.reset}>
          {t('reset')}
        </Button>
      )}
    </>
  );
};

export const BoardFilters = ({ filters, vacancies }: MoreFiltersProps) => {
  const sources = [...new Set(vacancies.map((vacancy) => vacancy.source).filter(Boolean))].sort();
  const t = useTranslations('filters');
  const format = useFormat();

  return (
    <>
      <Segmented
        label={t('format')}
        value={filters.format}
        onChange={(id) => {
          filters.set({ format: id as BoardFilterState['format'] });
        }}
        options={[
          { id: 'all', label: t('all') },
          { id: 'remote', label: format.workFormat('remote') },
          { id: 'hybrid', label: format.workFormat('hybrid') },
          { id: 'office', label: format.workFormat('office') },
        ]}
      />
      <Select
        label={t('source')}
        prefix
        icon="filter"
        value={filters.source}
        onChange={(id) => {
          filters.set({ source: id });
        }}
        options={[
          { id: 'all', label: t('all') },
          ...sources.map((source) => ({ id: source ?? '', label: source ?? '' })),
        ]}
      />
      <Select
        label={t('salary')}
        icon="money"
        value={String(filters.salary)}
        display={
          filters.salary === 0
            ? t('anySalaryLong')
            : t('from', { amount: format.usd(filters.salary) })
        }
        onChange={(id) => {
          filters.set({ salary: Number(id) });
        }}
        options={[
          { id: '0', label: t('anySalary') },
          ...SALARY_STEPS.map((step) => ({
            id: String(step),
            label: t('from', { amount: format.usd(step) }),
          })),
        ]}
      />
      <MoreFilters filters={filters} vacancies={vacancies} />
    </>
  );
};
