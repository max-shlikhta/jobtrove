import type { Stage, Vacancy, VacancyEvent } from '@/lib/types';

export type VacancyPartProps = {
  vacancy: Vacancy;
  reload: () => void;
};

export type StepperProps = {
  stages: Stage[];
  current: Stage | undefined;
  events: VacancyEvent[];
  busy: boolean;
  onMove: (stage: Stage) => void;
  onEditDate: (event: VacancyEvent) => void;
};

export type HeroProps = {
  vacancy: Vacancy;
  stage: Stage | undefined;
  nextStage: Stage | undefined;
  moving: boolean;
  onBack: () => void;
  onMove: (stageId: string) => void;
  onEdit: () => void;
  onRemove: () => void;
};

export type NextStepProps = {
  vacancy: Vacancy;
  onSaved: (vacancy: Vacancy) => void;
  // A done step is not a stage change: the card then offers the next stage.
  suggestedStage: Stage | undefined;
  onDone: () => void;
  onMove: (stage: Stage) => void;
  onDismiss: () => void;
  // The phone keeps «Перенести» and «Крок виконано» in a bar at the bottom.
  compact?: boolean;
};

export type NextStepEditorProps = {
  vacancy: Vacancy;
  open: boolean;
  // «Перенести» changes only the time; «Змінити» both.
  mode: 'edit' | 'reschedule';
  onClose: () => void;
  onSaved: (vacancy: Vacancy) => void;
};

export type EventDateProps = {
  vacancyId: string;
  event: VacancyEvent;
  onClose: () => void;
  onSaved: () => void;
};

export type TimelineProps = {
  vacancy: Vacancy;
  onAdd: () => void;
  onEdit: (event: VacancyEvent) => void;
  limit?: number | undefined;
};

export type FeedbackProps = {
  vacancy: Vacancy;
  stages: Stage[];
  onAdd: () => void;
  onEdit: (event: VacancyEvent) => void;
};

export type VacancyTab = 'timeline' | 'details' | 'feedback' | 'people';

export type PrepProps = {
  vacancy: Vacancy;
  stage: Stage | undefined;
  onSaved: (vacancy: Vacancy) => void;
};
