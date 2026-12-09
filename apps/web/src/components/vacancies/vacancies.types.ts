import type { Stage, VacancySummary } from '@/lib/types';

export type VacanciesTab = 'active' | 'rejected' | 'archived' | 'all';

export type SortKey = 'updated' | 'salary' | 'title';

export type Sort = { key: SortKey; desc: boolean };

export type VacanciesTableProps = {
  rows: VacancySummary[];
  stages: Stage[];
  selected: Set<string>;
  onSelect: (ids: string[], picked: boolean) => void;
  sort: Sort;
  onSort: (key: SortKey) => void;
};

export type BulkBarProps = {
  count: number;
  stages: Stage[];
  busy: boolean;
  onMove: (stageId: string) => void;
  onArchive: () => void;
  // Shown for two to four picked rows.
  onCompare?: (() => void) | undefined;
  onClear: () => void;
};

export type CompareSheetProps = {
  open: boolean;
  vacancies: VacancySummary[];
  stages: Stage[];
  onClose: () => void;
};

export type CompareRow = {
  label: string;
  value: (vacancy: VacancySummary) => string | null;
  // The column that wins this row, when the values can be weighed against each other.
  best?: (vacancies: VacancySummary[]) => string | null;
};
