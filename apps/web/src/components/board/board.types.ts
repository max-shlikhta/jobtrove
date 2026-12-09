import type { VacancySummary, WorkFormat } from '@/lib/types';

export type BoardFilterState = {
  format: WorkFormat | 'all';
  source: string;
  // Dollars a month: «від» what the vacancy pays at best, «до» what it pays at least; 0 for any.
  salary: number;
  salaryTo: number;
  seniority: string;
  // Saved within this many days; 0 for any time.
  added: number;
  // No stage change for at least this many days; 0 for any.
  quiet: number;
};

export type BoardFiltersValue = BoardFilterState & {
  set: (patch: Partial<BoardFilterState>) => void;
  matches: (vacancy: VacancySummary) => boolean;
  // How many filters are set, and back to none.
  count: number;
  reset: () => void;
};

export type MoreFiltersProps = {
  filters: BoardFiltersValue;
  vacancies: VacancySummary[];
};

// Where a dragged card would land: a column, and the place among the cards shown in it.
export type DropAt = { stageId: string; index: number };

export type ClosedStagesProps = {
  vacancies: VacancySummary[];
  // While a card is dragged the two chips take it: a drop there closes the vacancy.
  dragging: boolean;
  onDrop: (vacancyId: string, stageId: string) => void;
};
