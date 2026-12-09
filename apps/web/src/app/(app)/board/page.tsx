'use client';

import { useTranslations } from 'next-intl';
import { Fragment, useDeferredValue, useMemo, useState } from 'react';
import { AppHeader, useShell } from '@/components/app-shell';
import { ClaudeBanner, TodayHero, WeeklyGoalBar } from '@/components/board/board-extras';
import { BoardFilters, useBoardFilters } from '@/components/board/board-filters';
import { ClosedStages } from '@/components/board/closed-stages';
import { SearchHighlight } from '@/components/search/search-highlight';
import { StageSummary } from '@/components/board/stage-summary';
import { Icon } from '@/components/icon';
import {
  Button,
  cx,
  EmptyState,
  ErrorNote,
  IconButton,
  SkeletonCard,
  StageDot,
} from '@/components/ui';
import { VacancyCard } from '@/components/vacancy-card';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import { matches, searchTerms, vacancyText } from '@/lib/search';
import { useSession } from '@/lib/session';
import { isProgressStage, stageTone } from '@/lib/stages';
import type { DropAt } from '@/components/board/board.types';
import type { VacancySummary } from '@/lib/types';
import { useResource } from '@/lib/use-resource';

// Where a dragged card will land, between two cards of a column.
const DropLine = () => (
  <span aria-hidden="true" className="-my-[7px] block h-1 rounded-full bg-accent" />
);

const BoardPage = () => {
  const { stages } = useSession();
  const { openAdd, refresh } = useShell();
  const { data, error, reload, replace } = useResource<VacancySummary[]>('/vacancies');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim());
  const filters = useBoardFilters();
  const [mobileStage, setMobileStage] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropAt, setDropAt] = useState<DropAt | null>(null);
  const [moveError, setMoveError] = useState<unknown>(null);
  const t = useTranslations('board');
  const format = useFormat();
  const { errorMessage } = useLabels();

  const columns = stages.filter(isProgressStage);
  const inBoard = useMemo(
    () => (data ?? []).filter((vacancy) => columns.some((stage) => stage.id === vacancy.stageId)),
    [data, columns],
  );
  const visible = useMemo(() => {
    const terms = searchTerms(deferredQuery);
    return inBoard.filter(
      (vacancy) =>
        matches(
          vacancyText(vacancy, vacancy.workFormat && format.workFormat(vacancy.workFormat)),
          terms,
        ) && filters.matches(vacancy),
    );
  }, [inBoard, deferredQuery, filters, format]);
  const byStage = useMemo(() => {
    const groups = new Map<string, VacancySummary[]>(columns.map((stage) => [stage.id, []]));

    for (const vacancy of visible) {
      groups.get(vacancy.stageId)?.push(vacancy);
    }

    return groups;
  }, [columns, visible]);

  const activeMobile =
    columns.find((stage) => stage.id === mobileStage) ??
    columns.find((stage) => (byStage.get(stage.id)?.length ?? 0) > 0) ??
    columns[0];

  // The card moves at once; the server's answer (or a failure) settles it.
  const move = async (vacancyId: string, stageId: string) => {
    const vacancy = data?.find((item) => item.id === vacancyId);

    if (!data || !vacancy || vacancy.stageId === stageId) {
      return;
    }

    replace(
      data.map((item) =>
        item.id === vacancyId
          ? { ...item, stageId, stageChangedAt: new Date().toISOString() }
          : item,
      ),
    );
    setMoveError(null);

    try {
      await api(`/vacancies/${vacancyId}/stage`, { method: 'POST', body: { stageId } });
    } catch (caught) {
      setMoveError(caught);
    }

    reload();
    refresh();
  };

  // Where among a column's cards the pointer is: before the first card whose middle is below it.
  const placeIn = (column: HTMLElement, y: number) =>
    [...column.querySelectorAll<HTMLElement>('[data-card]')]
      .filter((card) => card.dataset.card !== dragging)
      .filter((card) => {
        const box = card.getBoundingClientRect();
        return box.top + box.height / 2 < y;
      }).length;

  // A drop puts the card at that place in the column, moving it to the stage first if it came
  // from another. The order is of the whole column, cards hidden by a filter included: the card
  // goes just before the shown card it was dropped above, or after the last shown one.
  const drop = async (vacancyId: string, { stageId, index }: DropAt) => {
    const vacancy = data?.find((item) => item.id === vacancyId);

    if (!data || !vacancy) {
      return;
    }

    const shown = (byStage.get(stageId) ?? []).filter((item) => item.id !== vacancyId);
    const column = inBoard.filter((item) => item.stageId === stageId && item.id !== vacancyId);
    const before = shown[index];
    const after = shown[index - 1];
    const at = before ? column.indexOf(before) : after ? column.indexOf(after) + 1 : column.length;
    const moved = { ...vacancy, stageId };
    const ordered = [...column.slice(0, at), moved, ...column.slice(at)];

    if (
      vacancy.stageId === stageId &&
      ordered.every(
        (item, place) => inBoard.filter((card) => card.stageId === stageId)[place]?.id === item.id,
      )
    ) {
      return;
    }

    const inOrder = new Set(ordered.map((item) => item.id));
    replace([
      ...ordered.map((item) =>
        item.id === vacancyId && vacancy.stageId !== stageId
          ? { ...item, stageChangedAt: new Date().toISOString() }
          : item,
      ),
      ...data.filter((item) => !inOrder.has(item.id)),
    ]);
    setMoveError(null);

    try {
      if (vacancy.stageId !== stageId) {
        await api(`/vacancies/${vacancyId}/stage`, { method: 'POST', body: { stageId } });
      }

      await api('/vacancies/order', {
        method: 'POST',
        body: { stageId, ids: ordered.map((item) => item.id) },
      });
    } catch (caught) {
      setMoveError(caught);
    }

    reload();
    refresh();
  };

  const empty = data !== undefined && inBoard.length === 0;

  return (
    <>
      <AppHeader
        eyebrow={
          <>
            <span className="lg:hidden">
              {format.shortToday()} · {t('active', { count: inBoard.length })}
            </span>
            <span className="hidden lg:inline">{format.today()}</span>
          </>
        }
        title={t('title')}
        search={{ value: query, onChange: setQuery }}
      />
      <SearchHighlight query={deferredQuery} />

      {error && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {moveError !== null && <ErrorNote>{errorMessage(moveError)}</ErrorNote>}

      <div className="hidden lg:block">
        <StageSummary vacancies={inBoard} />
      </div>
      <TodayHero />
      <ClaudeBanner vacancies={data ?? []} />

      {empty ? (
        <EmptyState
          icon="board"
          title={t('emptyTitle')}
          action={
            <Button
              variant="primary"
              icon="link"
              onClick={() => {
                openAdd();
              }}
            >
              {t('addByLink')}
            </Button>
          }
        >
          {t('emptyText')}
        </EmptyState>
      ) : (
        <>
          <div className="hidden flex-wrap items-center gap-2.5 lg:flex">
            <BoardFilters filters={filters} vacancies={inBoard} />
            <span className="ml-auto inline-flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
              <Icon name="grip" size={16} />
              {dragging ? t('dropToClose') : t('dragHint')}
            </span>
            <ClosedStages
              vacancies={data ?? []}
              dragging={dragging !== null}
              onDrop={(id, stageId) => {
                setDragging(null);
                setDropAt(null);
                void move(id, stageId);
              }}
            />
          </div>

          {/* Phone: one stage at a time, picked from chips that scroll sideways. */}
          <div className="flex flex-col gap-3 lg:hidden">
            <div
              role="tablist"
              aria-label={t('stages')}
              className="-mx-[18px] flex gap-2 overflow-x-auto px-[18px] pb-0.5 no-scrollbar sm:-mx-6 sm:px-6"
            >
              {columns.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={stage.id === activeMobile?.id}
                  onClick={() => {
                    setMobileStage(stage.id);
                  }}
                  className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-border bg-surface px-3.5 text-[13.5px] font-bold whitespace-nowrap shadow-xs aria-selected:border-foreground aria-selected:bg-foreground aria-selected:text-background"
                >
                  <StageDot tone={stageTone(stage)} className="size-2" />
                  {stage.name}
                  <span className="font-extrabold opacity-60">
                    {byStage.get(stage.id)?.length ?? 0}
                  </span>
                </button>
              ))}
            </div>
            {!data ? (
              <>
                <SkeletonCard />
                <SkeletonCard />
              </>
            ) : (
              activeMobile && (
                <div className="appear-list flex flex-col gap-2.5">
                  {(byStage.get(activeMobile.id) ?? []).map((vacancy) => (
                    <VacancyCard
                      key={vacancy.id}
                      vacancy={vacancy}
                      stage={activeMobile}
                      layout="row"
                    />
                  ))}
                  {(byStage.get(activeMobile.id)?.length ?? 0) === 0 && (
                    <EmptyState icon="board" title={t('emptyStage')} compact />
                  )}
                </div>
              )
            )}
            <WeeklyGoalBar />
            <ClosedStages
              vacancies={data ?? []}
              dragging={false}
              onDrop={(id, stageId) => void move(id, stageId)}
            />
          </div>

          {/* Computer: every stage side by side; cards are dragged between them. */}
          <div className="relative -mx-8 hidden lg:block">
            <div className="hscroll overflow-x-auto scroll-px-8 px-8 pt-0.5 pb-3.5">
              <div className="flex min-w-max items-start gap-3">
                {columns.map((stage) => {
                  const cards = byStage.get(stage.id) ?? [];
                  const tone = stageTone(stage);
                  return (
                    <section
                      key={stage.id}
                      id={`stage-${stage.id}`}
                      aria-label={stage.name}
                      onDragOver={(event) => {
                        if (dragging) {
                          event.preventDefault();
                          const index = placeIn(event.currentTarget, event.clientY);
                          setDropAt((current) =>
                            current?.stageId === stage.id && current.index === index
                              ? current
                              : { stageId: stage.id, index },
                          );
                        }
                      }}
                      onDragLeave={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                          setDropAt((current) => (current?.stageId === stage.id ? null : current));
                        }
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        const id = event.dataTransfer.getData('text/plain');
                        const place = {
                          stageId: stage.id,
                          index: placeIn(event.currentTarget, event.clientY),
                        };
                        setDropAt(null);
                        setDragging(null);
                        void drop(id, place);
                      }}
                      className={cx(
                        'appear-list flex min-h-40 w-[250px] flex-none scroll-ml-4 flex-col gap-2.5 rounded-[20px] bg-sunken p-2 shadow-[inset_0_0_0_1px_var(--sunken-edge)] transition-[background,box-shadow]',
                        dropAt?.stageId === stage.id &&
                          'bg-accent-soft shadow-[inset_0_0_0_2px_var(--accent-border)]',
                      )}
                    >
                      <div className="flex items-center gap-2 px-1 pt-1 pb-0.5">
                        <StageDot tone={tone} ring />
                        <span className="text-[14px] font-extrabold">{stage.name}</span>
                        <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full border border-border bg-surface px-[7px] text-xs font-extrabold text-secondary-foreground">
                          {cards.length}
                        </span>
                        <IconButton
                          icon="plus"
                          label={t('addTo', { stage: stage.name })}
                          variant="ghost"
                          size="sm"
                          className="ml-auto"
                          onClick={() => {
                            openAdd(stage.id);
                          }}
                        />
                      </div>
                      {!data && <SkeletonCard />}
                      {cards.map((vacancy) => (
                        <Fragment key={vacancy.id}>
                          {dropAt?.stageId === stage.id &&
                            dropAt.index ===
                              cards
                                .filter((card) => card.id !== dragging)
                                .findIndex((card) => card.id === vacancy.id) && <DropLine />}
                          <VacancyCard
                            vacancy={vacancy}
                            stage={stage}
                            draggable
                            dragged={vacancy.id === dragging}
                            onDragStart={setDragging}
                            onDragEnd={() => {
                              setDragging(null);
                              setDropAt(null);
                            }}
                          />
                        </Fragment>
                      ))}
                      {dropAt?.stageId === stage.id &&
                        cards.length > 0 &&
                        dropAt.index === cards.filter((card) => card.id !== dragging).length && (
                          <DropLine />
                        )}
                      {data && cards.length === 0 && (
                        <span className="flex h-24 items-center justify-center rounded-[15px] border border-dashed border-border-strong text-center text-[12.5px] font-semibold text-muted-foreground">
                          {dragging ? t('dropHere') : t('empty')}
                        </span>
                      )}
                    </section>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
};

export default BoardPage;
