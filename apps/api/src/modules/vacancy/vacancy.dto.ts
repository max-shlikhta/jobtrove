import type { VacancyContact } from '../contact/contact.model.js';
import type { VacancyFile } from '../file/file.model.js';
import type { VacancyNote } from '../note/note.model.js';
import type { VacancyEvent } from '../timeline/timeline.model.js';
import type { Vacancy } from './vacancy.model.js';

export const toVacancySummaryDto = (vacancy: Vacancy) => ({
  id: vacancy.id,
  title: vacancy.title,
  company: vacancy.company
    ? { id: vacancy.company.id, name: vacancy.company.name, website: vacancy.company.website }
    : null,
  stageId: vacancy.stageId,
  url: vacancy.url,
  source: vacancy.source,
  location: vacancy.location,
  workFormat: vacancy.workFormat,
  seniority: vacancy.seniority,
  salaryMin: vacancy.salaryMin,
  salaryMax: vacancy.salaryMax,
  salaryCurrency: vacancy.salaryCurrency,
  salaryPeriod: vacancy.salaryPeriod,
  stack: vacancy.stack,
  nextStep: vacancy.nextStep,
  nextStepAt: vacancy.nextStepAt,
  priority: vacancy.priority,
  addedBy: vacancy.addedBy,
  appliedAt: vacancy.appliedAt,
  stageChangedAt: vacancy.stageChangedAt,
  savedAt: vacancy.savedAt,
  createdAt: vacancy.createdAt,
  updatedAt: vacancy.updatedAt,
});

export const toEventDto = (event: VacancyEvent) => ({
  id: event.id,
  vacancyId: event.vacancyId,
  type: event.type,
  title: event.title,
  details: event.details,
  occurredAt: event.occurredAt,
  durationMinutes: event.durationMinutes,
  participants: event.participants,
  rating: event.rating,
  feedback: event.feedback,
  stageId: event.stageId,
  createdAt: event.createdAt,
});

export const toNoteDto = (note: VacancyNote) => ({
  id: note.id,
  body: note.body,
  createdAt: note.createdAt,
  updatedAt: note.updatedAt,
});

export const toContactDto = (contact: VacancyContact) => ({
  id: contact.id,
  name: contact.name,
  role: contact.role,
  email: contact.email,
  phone: contact.phone,
  link: contact.link,
});

export const toFileDto = (file: VacancyFile) => ({
  id: file.id,
  vacancyId: file.vacancyId,
  name: file.name,
  contentType: file.contentType,
  size: file.size,
  sentAt: file.sentAt,
  createdAt: file.createdAt,
});

export const toVacancyDto = (
  vacancy: Vacancy,
  related: {
    events: VacancyEvent[];
    notes: VacancyNote[];
    contacts: VacancyContact[];
    files: VacancyFile[];
  },
) => ({
  ...toVacancySummaryDto(vacancy),
  employment: vacancy.employment,
  description: vacancy.description,
  requirements: vacancy.requirements,
  benefits: vacancy.benefits,
  prep: vacancy.prep,
  events: related.events.map(toEventDto),
  notes: related.notes.map(toNoteDto),
  contacts: related.contacts.map(toContactDto),
  files: related.files.map(toFileDto),
});
