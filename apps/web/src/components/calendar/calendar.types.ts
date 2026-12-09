import type { CalendarItem } from '@/lib/types';

export type CalendarView = 'week' | 'month' | 'list';

// A day of the grid: its key in Kyiv time (YYYY-MM-DD) and its date at noon.
export type GridDay = { key: string; date: Date; inMonth: boolean };

export type CalendarGridProps = {
  days: GridDay[];
  items: Map<string, CalendarItem[]>;
  today: string;
  selected: string;
  onSelect: (key: string) => void;
};

export type DayListProps = {
  items: CalendarItem[];
  empty: string;
};
