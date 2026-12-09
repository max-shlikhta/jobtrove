export type CalendarItemKind = 'event' | 'next_step' | 'applied';

export type CalendarItem = {
  id: string;
  kind: CalendarItemKind;
  type: string;
  vacancyId: string;
  vacancyTitle: string;
  company: string;
  stageId: string;
  title: string;
  at: Date;
  durationMinutes: number | null;
  participants: string | null;
};
