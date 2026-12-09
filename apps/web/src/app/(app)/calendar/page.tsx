'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { AppHeader, useShell } from '@/components/app-shell';
import { CalendarGrid } from '@/components/calendar/calendar-grid';
import { CalendarRow } from '@/components/calendar/calendar-item';
import {
  addDays,
  byDay,
  monthGrid,
  noon,
  rangeOf,
  weekGrid,
} from '@/components/calendar/calendar-dates';
import type { CalendarView } from '@/components/calendar/calendar.types';
import { SubscriptionCard } from '@/components/calendar/subscription-card';
import {
  Button,
  Card,
  EmptyState,
  ErrorNote,
  IconButton,
  Segmented,
  Skeleton,
  StageDot,
} from '@/components/ui';
import { kyivDayKey, useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import { useSession } from '@/lib/session';
import { isProgressStage, stageTone } from '@/lib/stages';
import type { CalendarItem } from '@/lib/types';
import { useResource } from '@/lib/use-resource';

const VIEWS: CalendarView[] = ['week', 'month', 'list'];

const Group = ({
  title,
  items,
  highlightFirst = false,
}: {
  title: string;
  items: CalendarItem[];
  highlightFirst?: boolean;
}) => (
  <div className="flex flex-col gap-2">
    <h3 className="text-[12px] font-extrabold tracking-[0.05em] text-muted-foreground uppercase">
      {title}
    </h3>
    {items.map((item, index) => (
      <CalendarRow key={item.id} item={item} highlight={highlightFirst && index === 0} />
    ))}
  </div>
);

const CalendarPage = () => {
  const { stages } = useSession();
  const { summary } = useShell();
  const t = useTranslations('calendar');
  const format = useFormat();
  const { errorMessage } = useLabels();
  const longDay = (value: Date) => `${format.weekday(value, 'long')}, ${format.day(value)}`;
  const [view, setView] = useState<CalendarView>('month');
  const [anchor, setAnchor] = useState(() => {
    const now = new Date();
    return noon(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const today = kyivDayKey(new Date());
  const [selected, setSelected] = useState(today);

  const days = useMemo(
    () => (view === 'week' ? weekGrid(anchor) : monthGrid(anchor)),
    [view, anchor],
  );
  const { data, error } = useResource<CalendarItem[]>(`/calendar?${rangeOf(days)}`);
  const thisWeek = useMemo(() => weekGrid(new Date()), []);
  const { data: weekData } = useResource<CalendarItem[]>(`/calendar?${rangeOf(thisWeek)}`);
  const items = useMemo(() => byDay(data ?? []), [data]);

  const step = (direction: 1 | -1) => {
    setAnchor((current) =>
      view === 'week'
        ? addDays(current, direction * 7)
        : noon(current.getFullYear(), current.getMonth() + direction, 1),
    );
  };

  const goToday = () => {
    const now = new Date();
    setAnchor(noon(now.getFullYear(), now.getMonth(), now.getDate()));
    setSelected(today);
  };

  const todayItems = (weekData ?? []).filter((item) => kyivDayKey(item.at) === today);
  const laterItems = (weekData ?? []).filter((item) => kyivDayKey(item.at) > today);
  const monthDays = days.filter((day) => day.inMonth);
  const listDays = monthDays.filter((day) => (items.get(day.key)?.length ?? 0) > 0);
  const selectedItems = items.get(selected) ?? [];
  const selectedDate = new Date(`${selected}T12:00:00`);
  const title =
    view === 'week'
      ? `${format.day(days[0]?.date ?? anchor)} – ${format.day(days.at(-1)?.date ?? anchor)}`
      : format.monthYear(anchor);
  const events = summary?.eventsThisWeek;

  return (
    <>
      <AppHeader
        eyebrow={
          events === undefined
            ? t('eyebrow')
            : events === 0
              ? t('noEventsWeek')
              : t('eventsWeek', { count: events })
        }
        title={t('title')}
      />
      <div className="-mt-1 flex flex-wrap gap-x-3.5 gap-y-1.5">
        {stages.filter(isProgressStage).map((stage) => (
          <span
            key={stage.id}
            className="inline-flex items-center gap-1.5 text-[12px] font-bold text-secondary-foreground"
          >
            <StageDot tone={stageTone(stage)} className="size-2" />
            {stage.name}
          </span>
        ))}
      </div>

      {error && <ErrorNote>{errorMessage(error)}</ErrorNote>}

      {/* Wide: the calendar with the subscription card under it on the left, the day's events on
          the right; their second row takes what the right column has over, so no gap opens. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[auto_1fr] lg:gap-5">
        <Card className="gap-0! overflow-hidden p-0! lg:col-start-1 lg:row-start-1">
          <div className="flex flex-wrap items-center gap-2 border-b border-divider p-3 lg:px-4">
            <IconButton
              icon="chevronLeft"
              size="sm"
              label={t('previous')}
              onClick={() => {
                step(-1);
              }}
            />
            <IconButton
              icon="chevronRight"
              size="sm"
              label={t('next')}
              onClick={() => {
                step(1);
              }}
            />
            <h2 className="px-1 text-[17px] font-extrabold tracking-[-0.01em]">{title}</h2>
            <Button size="sm" onClick={goToday}>
              {t('today')}
            </Button>
            <span className="flex-1" />
            <Segmented
              label={t('view')}
              size="sm"
              value={view}
              options={VIEWS.map((id) => ({ id, label: t(`views.${id}`) }))}
              onChange={(value) => {
                setView(value as CalendarView);
              }}
            />
          </div>

          {data === undefined ? (
            <Skeleton className="m-4 h-80" />
          ) : view === 'list' ? (
            listDays.length === 0 ? (
              <EmptyState icon="calendar" title={t('noEventsMonth')} compact>
                {t('emptyText')}
              </EmptyState>
            ) : (
              <div className="flex flex-col gap-5 p-4">
                {listDays.map((day) => (
                  <Group key={day.key} title={longDay(day.date)} items={items.get(day.key) ?? []} />
                ))}
              </div>
            )
          ) : (
            <CalendarGrid
              days={days}
              items={items}
              today={today}
              selected={selected}
              onSelect={setSelected}
            />
          )}
        </Card>

        <div className="flex flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:gap-5">
          {view !== 'list' && (
            <Card as="div" className="lg:hidden">
              <Group title={longDay(selectedDate)} items={selectedItems} />
              {selectedItems.length === 0 && (
                <p className="text-[13.5px] text-muted-foreground">{t('emptyDay')}</p>
              )}
            </Card>
          )}
          <Card className="hidden lg:flex" title={t('today')} subtitle={longDay(new Date())}>
            {todayItems.length === 0 ? (
              <p className="text-[13.5px] text-muted-foreground">{t('emptyToday')}</p>
            ) : (
              <div className="flex flex-col gap-2">
                {todayItems.map((item, index) => (
                  <CalendarRow key={item.id} item={item} highlight={index === 0} />
                ))}
              </div>
            )}
            {laterItems.length > 0 && <Group title={t('laterThisWeek')} items={laterItems} />}
          </Card>
        </div>
        <div className="lg:col-start-1 lg:row-start-2">
          <SubscriptionCard />
        </div>
      </div>
    </>
  );
};

export default CalendarPage;
