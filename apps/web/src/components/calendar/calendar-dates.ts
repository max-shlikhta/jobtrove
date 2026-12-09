import { kyivDayKey } from '@/lib/format';
import type { CalendarItem } from '@/lib/types';
import type { GridDay } from './calendar.types';

const DAY_MS = 24 * 60 * 60 * 1000;

export const noon = (year: number, month: number, day: number) => new Date(year, month, day, 12);

export const addDays = (date: Date, count: number) =>
  noon(date.getFullYear(), date.getMonth(), date.getDate() + count);

// Monday of the week a day is in.
export const weekStart = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));

export const monthGrid = (month: Date): GridDay[] => {
  const first = noon(month.getFullYear(), month.getMonth(), 1);
  const start = weekStart(first);
  const last = noon(month.getFullYear(), month.getMonth() + 1, 0);
  const weeks = Math.ceil((Math.round((last.getTime() - start.getTime()) / DAY_MS) + 1) / 7);
  return Array.from({ length: weeks * 7 }, (_, index) => {
    const date = addDays(start, index);
    return { key: kyivDayKey(date), date, inMonth: date.getMonth() === month.getMonth() };
  });
};

export const weekGrid = (day: Date): GridDay[] =>
  Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart(day), index);
    return { key: kyivDayKey(date), date, inMonth: true };
  });

// The range the server is asked for: from the first day's midnight to the day after the last.
export const rangeOf = (days: GridDay[]) => {
  const first = days[0]?.date ?? new Date();
  const last = days.at(-1)?.date ?? new Date();
  const from = new Date(first.getFullYear(), first.getMonth(), first.getDate());
  const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  return `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
};

export const byDay = (items: CalendarItem[]) => {
  const map = new Map<string, CalendarItem[]>();

  for (const item of items) {
    const key = kyivDayKey(item.at);
    map.set(key, [...(map.get(key) ?? []), item]);
  }

  return map;
};
