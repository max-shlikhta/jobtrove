'use client';

import { useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useDeferredValue, useMemo, useState } from 'react';
import { AppHeader, useShell } from '@/components/app-shell';
import { MoreFilters, SALARY_STEPS, useBoardFilters } from '@/components/board/board-filters';
import { SearchHighlight } from '@/components/search/search-highlight';
import { Card, cx, EmptyState, ErrorNote, LinkButton, Select, SkeletonCard } from '@/components/ui';
import { VacancyCard } from '@/components/vacancy-card';
import { BulkBar } from '@/components/vacancies/bulk-bar';
import { CompareSheet } from '@/components/vacancies/compare-sheet';
import { VacanciesTable } from '@/components/vacancies/vacancies-table';
import type { Sort, SortKey, VacanciesTab } from '@/components/vacancies/vacancies.types';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import { matches, searchTerms, vacancyText } from '@/lib/search';
import { useSession } from '@/lib/session';
import { isProgressStage } from '@/lib/stages';
import type { Stage, VacancySummary, WorkFormat } from '@/lib/types';
import { useResource } from '@/lib/use-resource';

const TABS: VacanciesTab[] = ['active', 'rejected', 'archived', 'all'];
const WORK_FORMATS: WorkFormat[] = ['remote', 'hybrid', 'office'];

const EXPORT_LIMIT = 500;

const inTab = (tab: VacanciesTab, stage: Stage | undefined) =>
  tab === 'all' ||
  (tab === 'active' && stage !== undefined && isProgressStage(stage)) ||
  stage?.kind === tab;

const salaryOf = (vacancy: VacancySummary) => vacancy.salaryMax ?? vacancy.salaryMin ?? -1;

const VacanciesView = () => {
  const { stages } = useSession();
  const { refresh } = useShell();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tabParam = params.get('tab');
  const t = useTranslations('vacancies');
  const tf = useTranslations('filters');
  const format = useFormat();
  const { errorMessage } = useLabels();
  const tab: VacanciesTab = TABS.some((item) => item === tabParam)
    ? (tabParam as VacanciesTab)
    : 'active';
  const { data, error, reload } = useResource<VacancySummary[]>('/vacancies');
  const [query, setQuery] = useState(params.get('q') ?? '');
  // A search from the phone's menu while this page is open changes ?q=: the field follows it.
  const [givenQuery, setGivenQuery] = useState(params.get('q'));

  if (givenQuery !== params.get('q')) {
    setGivenQuery(params.get('q'));
    setQuery(params.get('q') ?? '');
  }
  const deferredQuery = useDeferredValue(query.trim());
  const filters = useBoardFilters();
  const [stageFilter, setStageFilter] = useState('all');
  const [sort, setSort] = useState<Sort>({ key: 'updated', desc: true });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [comparing, setComparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [bulkError, setBulkError] = useState<unknown>(null);

  const stageOf = (vacancy: VacancySummary) => stages.find((item) => item.id === vacancy.stageId);
  const all = useMemo(() => data ?? [], [data]);
  const counts = Object.fromEntries(
    TABS.map((item) => [item, all.filter((vacancy) => inTab(item, stageOf(vacancy))).length]),
  ) as Record<VacanciesTab, number>;
  const sources = [
    ...new Set(all.map((vacancy) => vacancy.source).filter(Boolean)),
  ].sort() as string[];

  const rows = useMemo(() => {
    const terms = searchTerms(deferredQuery);
    const filtered = all.filter((vacancy) => {
      return (
        inTab(
          tab,
          stages.find((item) => item.id === vacancy.stageId),
        ) &&
        (stageFilter === 'all' || vacancy.stageId === stageFilter) &&
        matches(
          vacancyText(
            vacancy,
            stages.find((item) => item.id === vacancy.stageId)?.name,
            vacancy.workFormat && format.workFormat(vacancy.workFormat),
          ),
          terms,
        ) &&
        filters.matches(vacancy)
      );
    });
    const value = (vacancy: VacancySummary): number | string =>
      sort.key === 'title'
        ? vacancy.title.toLowerCase()
        : sort.key === 'salary'
          ? salaryOf(vacancy)
          : Date.parse(vacancy.updatedAt);
    return filtered.sort((a, b) => {
      const order = value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0;
      return sort.desc ? -order : order;
    });
  }, [all, tab, stages, stageFilter, deferredQuery, filters, sort, format]);

  const pickedIds = rows.filter((row) => selected.has(row.id)).map((row) => row.id);
  const exportIds = pickedIds.length > 0 ? pickedIds : rows.map((row) => row.id);
  const exportHref = `/api/v1/vacancies/export.xlsx${
    exportIds.length > 0 && exportIds.length <= EXPORT_LIMIT ? `?ids=${exportIds.join(',')}` : ''
  }`;

  const setTab = (next: VacanciesTab) => {
    const search = new URLSearchParams(params.toString());

    if (next === 'active') {
      search.delete('tab');
    } else {
      search.set('tab', next);
    }

    setSelected(new Set());
    setStageFilter('all');
    router.replace(`${pathname}${search.size > 0 ? `?${search.toString()}` : ''}`, {
      scroll: false,
    });
  };

  const select = (ids: string[], picked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);

      for (const id of ids) {
        if (picked) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }

      return next;
    });
  };

  const moveAll = async (stageId: string) => {
    setBusy(true);
    setBulkError(null);

    try {
      // One move per vacancy: each keeps its own history record.
      for (const id of pickedIds) {
        const vacancy = all.find((item) => item.id === id);

        if (vacancy && vacancy.stageId !== stageId) {
          await api(`/vacancies/${id}/stage`, { method: 'POST', body: { stageId } });
        }
      }

      setSelected(new Set());
    } catch (caught) {
      setBulkError(caught);
    } finally {
      setBusy(false);
      reload();
      refresh();
    }
  };

  const archived = stages.find((stage) => stage.kind === 'archived');
  const tabStages = stages.filter((stage) => inTab(tab, stage));
  const active = counts.active;

  return (
    <>
      <AppHeader
        eyebrow={`${t('count', { count: all.length })} · ${t('active', { count: active })}`}
        title={t('title')}
        search={{ value: query, onChange: setQuery }}
      />
      <SearchHighlight query={deferredQuery} />

      {error && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {bulkError !== null && <ErrorNote>{errorMessage(bulkError)}</ErrorNote>}

      <Card className="gap-0! overflow-hidden p-0!">
        <div
          role="tablist"
          aria-label={t('list')}
          className="flex gap-1 overflow-x-auto border-b border-divider px-3 no-scrollbar lg:px-5"
        >
          {TABS.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={tab === item}
              onClick={() => {
                setTab(item);
              }}
              className={cx(
                '-mb-px flex h-12 shrink-0 items-center gap-2 border-b-2 px-2.5 text-[13.5px] font-bold transition-colors',
                tab === item
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {t(`tabs.${item}`)}
              <span
                className={cx(
                  'rounded-full px-1.5 text-[11.5px] font-extrabold',
                  tab === item ? 'bg-accent-soft text-accent-text' : 'bg-chip',
                )}
              >
                {counts[item]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 px-3 py-3 lg:px-5">
          <Select
            label={t('stage')}
            prefix
            icon="filter"
            value={stageFilter}
            onChange={setStageFilter}
            options={[
              { id: 'all', label: t('allStages') },
              ...tabStages.map((stage) => ({ id: stage.id, label: stage.name })),
            ]}
          />
          <Select
            label={tf('source')}
            icon="link"
            value={filters.source}
            display={filters.source === 'all' ? tf('source') : filters.source}
            onChange={(id) => {
              filters.set({ source: id });
            }}
            options={[
              { id: 'all', label: t('allSources') },
              ...sources.map((source) => ({ id: source, label: source })),
            ]}
          />
          <Select
            label={t('format')}
            icon="globe"
            value={filters.format}
            display={filters.format === 'all' ? t('format') : format.workFormat(filters.format)}
            onChange={(id) => {
              filters.set({ format: id as WorkFormat | 'all' });
            }}
            options={[
              { id: 'all', label: tf('anyLevel') },
              ...WORK_FORMATS.map((item) => ({
                id: item,
                label: format.workFormat(item),
              })),
            ]}
          />
          <Select
            label={tf('salary')}
            icon="money"
            value={String(filters.salary)}
            display={
              filters.salary === 0
                ? tf('salary')
                : tf('from', { amount: format.usd(filters.salary) })
            }
            onChange={(id) => {
              filters.set({ salary: Number(id) });
            }}
            options={[
              { id: '0', label: tf('anySalary') },
              ...SALARY_STEPS.map((step) => ({
                id: String(step),
                label: tf('from', { amount: format.usd(step) }),
              })),
            ]}
          />
          <MoreFilters filters={filters} vacancies={all} />
          <span className="flex-1" />
          {pickedIds.length > 0 && (
            <BulkBar
              count={pickedIds.length}
              stages={stages}
              busy={busy}
              onMove={(stageId) => void moveAll(stageId)}
              onArchive={() => {
                if (archived) {
                  void moveAll(archived.id);
                }
              }}
              onCompare={
                pickedIds.length >= 2 && pickedIds.length <= 4
                  ? () => {
                      setComparing(true);
                    }
                  : undefined
              }
              onClear={() => {
                setSelected(new Set());
              }}
            />
          )}
          <LinkButton
            href={exportHref}
            icon="download"
            download
            aria-disabled={rows.length === 0}
            className={rows.length === 0 ? 'pointer-events-none opacity-55' : undefined}
          >
            Excel
          </LinkButton>
        </div>

        {!data ? (
          <div className="flex flex-col gap-3 p-5">
            <SkeletonCard lines={2} />
            <SkeletonCard lines={2} />
          </div>
        ) : rows.length === 0 ? (
          <div className="border-t border-divider">
            <EmptyState icon="list" title={t('nothingFound')} compact>
              {all.length === 0 ? t('addFirst') : t('changeFilters')}
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="hidden border-t border-divider lg:block">
              <VacanciesTable
                rows={rows}
                stages={stages}
                selected={selected}
                onSelect={select}
                sort={sort}
                onSort={(key: SortKey) => {
                  setSort((current) =>
                    current.key === key
                      ? { key, desc: !current.desc }
                      : { key, desc: key !== 'title' },
                  );
                }}
              />
            </div>
            <ul className="appear-list flex flex-col gap-2.5 border-t border-divider bg-background p-3 lg:hidden">
              {rows.map((vacancy) => (
                <li key={vacancy.id}>
                  <VacancyCard vacancy={vacancy} stage={stageOf(vacancy)} layout="row" />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      {data && rows.length > 0 && (
        <p className="px-1 text-[12.5px] text-muted-foreground">
          {t('shown', { shown: rows.length, total: counts[tab] })}
          {pickedIds.length === 0 && ` ${t('exportHint')}`}
        </p>
      )}
      <CompareSheet
        open={comparing}
        vacancies={rows.filter((row) => selected.has(row.id))}
        stages={stages}
        onClose={() => {
          setComparing(false);
        }}
      />
    </>
  );
};

// useSearchParams needs a Suspense boundary when the page is built.
const VacanciesPage = () => (
  <Suspense>
    <VacanciesView />
  </Suspense>
);

export default VacanciesPage;
