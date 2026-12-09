import type { VacancyEvent } from './types';

export const isSystemEvent = (event: Pick<VacancyEvent, 'type'>) =>
  event.type === 'created' || event.type === 'stage';

// The record of the vacancy reaching a stage (added straight into it, or moved there): the latest.
export const stageEvent = (events: VacancyEvent[], stageId: string) =>
  events
    .filter((event) => isSystemEvent(event) && event.stageId === stageId)
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))[0];

// The stage the vacancy was in when something happened (an interview's stage for its feedback).
export const stageIdAt = (events: VacancyEvent[], at: string) =>
  events
    .filter((event) => isSystemEvent(event) && Date.parse(event.occurredAt) <= Date.parse(at))
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))[0]?.stageId ?? null;

// "Олена Коваль" → "ОК".
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join('');
