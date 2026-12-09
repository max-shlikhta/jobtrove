'use client';

import { useFormat } from '@/lib/format';
import { cx } from '../ui';
import { CalendarChip, useTone } from './calendar-item';
import type { CalendarGridProps } from './calendar.types';

const MAX_CHIPS = 3;

// A month (or one week) of days; a computer shows the events in each cell, a phone coloured dots
// and the picked day's list under the grid.
export const CalendarGrid = ({ days, items, today, selected, onSelect }: CalendarGridProps) => {
  const tone = useTone();
  const format = useFormat();
  const week = days.length === 7;

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-7 border-b border-divider">
        {format.weekdays().map((day, index) => (
          <span
            key={day}
            className={cx(
              'px-2.5 py-2 text-[11.5px] font-extrabold tracking-[0.05em] text-muted-foreground uppercase',
              index >= 5 && 'bg-sunken',
            )}
          >
            {day}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, index) => {
          const list = items.get(day.key) ?? [];
          const isToday = day.key === today;
          const weekend = index % 7 >= 5;
          return (
            <div
              key={day.key}
              className={cx(
                'flex flex-col gap-1 border-r border-b border-divider p-1 lg:p-1.5 [&:nth-child(7n)]:border-r-0',
                week ? 'min-h-[180px] lg:min-h-[420px]' : 'min-h-[64px] lg:min-h-[104px]',
                weekend && 'bg-sunken',
                !day.inMonth && 'opacity-50',
              )}
            >
              <button
                type="button"
                onClick={() => {
                  onSelect(day.key);
                }}
                aria-label={day.date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}
                aria-pressed={selected === day.key}
                className={cx(
                  'flex size-7 items-center justify-center self-start rounded-full text-[12.5px] font-bold tabular-nums',
                  isToday
                    ? 'btn-primary font-extrabold'
                    : selected === day.key
                      ? 'bg-accent-soft text-accent-text lg:bg-transparent lg:text-foreground'
                      : 'text-secondary-foreground hover:bg-chip',
                )}
              >
                {day.date.getDate()}
              </button>
              <div className="hidden min-w-0 flex-col gap-1 lg:flex">
                {list.slice(0, week ? undefined : MAX_CHIPS).map((item) => (
                  <CalendarChip key={item.id} item={item} />
                ))}
                {!week && list.length > MAX_CHIPS && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(day.key);
                    }}
                    className="self-start rounded-md px-1.5 text-[11.5px] font-bold text-accent-text hover:bg-chip"
                  >
                    {format.more(list.length - MAX_CHIPS)}
                  </button>
                )}
              </div>
              {list.length > 0 && (
                <span className="flex flex-wrap gap-[3px] px-1 lg:hidden" aria-hidden="true">
                  {list.slice(0, 4).map((item) => (
                    <span
                      key={item.id}
                      data-stage={tone(item)}
                      className="size-1.5 rounded-full bg-stage"
                    />
                  ))}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
