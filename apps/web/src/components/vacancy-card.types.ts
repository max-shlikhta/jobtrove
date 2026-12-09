import type { IconName } from './ui/ui.types';
import type { Stage, VacancySummary } from '@/lib/types';

export type CardStatus = {
  text: string;
  tone: 'plain' | 'accent' | 'warn' | 'success';
  icon: IconName;
};

export type VacancyCardProps = {
  vacancy: VacancySummary;
  stage: Stage | undefined;
  layout?: 'board' | 'row';
  draggable?: boolean;
  onDragStart?: (id: string) => void;
  onDragEnd?: () => void;
  // The card being dragged: it stays in place, faded, until it is dropped.
  dragged?: boolean;
};
