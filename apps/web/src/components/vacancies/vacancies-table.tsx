'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormat } from '@/lib/format';
import { Icon } from '../icon';
import { Checkbox, CompanyTile, cx, StagePill } from '../ui';
import { useCardStatus } from '../vacancy-card';
import type { SortKey, VacanciesTableProps } from './vacancies.types';

const STATUS_TONES = {
  plain: 'text-secondary-foreground',
  accent: 'text-accent-text',
  warn: 'text-gold-text',
  success: 'text-success',
};

const SortHead = ({
  label,
  sortKey,
  sort,
  onSort,
  className,
}: Pick<VacanciesTableProps, 'sort' | 'onSort'> & {
  label: string;
  sortKey: SortKey;
  className?: string;
}) => (
  <th
    scope="col"
    aria-sort={sort.key === sortKey ? (sort.desc ? 'descending' : 'ascending') : undefined}
    className={className}
  >
    <button
      type="button"
      onClick={() => {
        onSort(sortKey);
      }}
      className={cx(
        'inline-flex h-8 items-center gap-1 rounded-md uppercase hover:text-foreground',
        sort.key === sortKey && 'text-foreground',
      )}
    >
      {label}
      {sort.key === sortKey && (
        <Icon name="chevronDown" size={13} className={sort.desc ? '' : 'rotate-180'} />
      )}
    </button>
  </th>
);

// Every vacancy as a row: tick some to move or archive them together.
export const VacanciesTable = ({
  rows,
  stages,
  selected,
  onSelect,
  sort,
  onSort,
}: VacanciesTableProps) => {
  const router = useRouter();
  const t = useTranslations('table');
  const format = useFormat();
  const cardStatus = useCardStatus();
  const picked = rows.filter((row) => selected.has(row.id)).length;
  const head =
    'px-3 text-left text-[11.5px] font-extrabold tracking-[0.05em] text-muted-foreground';

  return (
    <div className="overflow-x-auto hscroll">
      <table className="w-full min-w-[960px] border-collapse">
        <thead>
          <tr className="h-11 border-b border-divider">
            <th scope="col" className="w-12 pl-5">
              <Checkbox
                label={t('selectAll')}
                checked={rows.length > 0 && picked === rows.length}
                mixed={picked > 0 && picked < rows.length}
                onChange={(value) => {
                  onSelect(
                    rows.map((row) => row.id),
                    value,
                  );
                }}
              />
            </th>
            <SortHead
              label={t('vacancy')}
              sortKey="title"
              sort={sort}
              onSort={onSort}
              className={head}
            />
            <th scope="col" className={cx(head, 'uppercase')}>
              {t('stage')}
            </th>
            <SortHead
              label={t('salary')}
              sortKey="salary"
              sort={sort}
              onSort={onSort}
              className={head}
            />
            <th scope="col" className={cx(head, 'uppercase')}>
              {t('source')}
            </th>
            <th scope="col" className={cx(head, 'uppercase')}>
              {t('nextStep')}
            </th>
            <SortHead
              label={t('updated')}
              sortKey="updated"
              sort={sort}
              onSort={onSort}
              className={cx(head, 'pr-5 text-right')}
            />
          </tr>
        </thead>
        <tbody>
          {rows.map((vacancy) => {
            const stage = stages.find((item) => item.id === vacancy.stageId);
            const status = cardStatus({ vacancy, stage });
            const company = vacancy.company?.name ?? '';
            const isPicked = selected.has(vacancy.id);
            return (
              <tr
                key={vacancy.id}
                onClick={() => {
                  router.push(`/vacancies/${vacancy.id}`);
                }}
                className={cx(
                  'h-[60px] cursor-pointer border-b border-divider transition-colors last:border-b-0',
                  isPicked ? 'bg-accent-soft/60' : 'hover:bg-sunken',
                )}
              >
                <td className="pl-5">
                  <Checkbox
                    label={t('select', { title: vacancy.title })}
                    checked={isPicked}
                    onChange={(value) => {
                      onSelect([vacancy.id], value);
                    }}
                  />
                </td>
                <td className="px-3">
                  <Link
                    href={`/vacancies/${vacancy.id}`}
                    onClick={(event) => {
                      event.stopPropagation();
                    }}
                    className="flex items-center gap-3"
                  >
                    <CompanyTile
                      name={company || vacancy.title}
                      company={vacancy.company}
                      size="sm"
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="max-w-[260px] truncate text-[13.5px] font-extrabold">
                        {vacancy.title}
                      </span>
                      <span className="truncate text-[12px] text-muted-foreground">{company}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-3">
                  <StagePill stage={stage} size="sm" />
                </td>
                <td className="px-3 text-[13px] font-extrabold whitespace-nowrap tabular-nums">
                  {format.salary(vacancy) ?? <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-3">
                  {vacancy.source ? (
                    <span className="inline-flex h-6 items-center rounded-[7px] border border-border px-2 text-[12px] font-bold text-secondary-foreground">
                      {vacancy.source}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-3">
                  <span
                    className={cx(
                      'flex max-w-[300px] items-center gap-1.5 text-[12.5px] font-bold',
                      STATUS_TONES[status.tone],
                    )}
                  >
                    <Icon name={status.icon} size={14} strokeWidth={2.2} className="shrink-0" />
                    <span className="truncate">{status.text}</span>
                  </span>
                </td>
                <td className="pr-5 text-right text-[12.5px] font-semibold whitespace-nowrap text-muted-foreground">
                  {format.shortDay(vacancy.updatedAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
