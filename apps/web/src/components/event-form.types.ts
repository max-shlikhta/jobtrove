import type { EventType, VacancyEvent } from '@/lib/types';

export type EventFormProps = {
  open: boolean;
  vacancyId: string;
  event?: VacancyEvent | undefined;
  // What a new event is at first ("Записати відгук" opens an interview).
  initialType?: EventType;
  onClose: () => void;
  onSaved: () => void;
};
