import { AppError } from '../../shared/app-error.js';
import { VacancyContact } from '../contact/contact.model.js';
import { VacancyNote } from '../note/note.model.js';
import { stageService } from '../stage/stage.service.js';
import type { VacancyImport } from './vacancy.import.schema.js';
import type { AddedBy } from './vacancy.model.js';
import { vacancyService } from './vacancy.service.js';

export const stageByKey = async (userId: string, key: string) => {
  const stage = await stageService.findByKey(userId, key);

  if (!stage) {
    throw new AppError('VALIDATION_ERROR', `Unknown stage "${key}"`, [
      { path: 'stage', message: `Unknown stage "${key}"` },
    ]);
  }

  return stage;
};

// A vacancy with its real history, note and contacts, as an inbox file or an AI agent gives it.
export const importVacancy = async (userId: string, input: VacancyImport, addedBy: AddedBy) => {
  // Every stage is checked before anything is written, so a bad request leaves no half vacancy.
  const stage = input.stage ? await stageByKey(userId, input.stage) : undefined;
  const history = await Promise.all(
    (input.stageHistory ?? []).map(async (entry) => ({
      stage: await stageByKey(userId, entry.stage),
      date: entry.date,
    })),
  );

  const { vacancy } = await vacancyService.create(
    userId,
    { ...input.vacancy, ...(stage && history.length === 0 && { stageId: stage.id }) },
    addedBy,
    input.savedAt ?? history[0]?.date,
  );

  for (const entry of history) {
    await vacancyService.move(userId, vacancy.id, entry.stage.id, entry.date);
  }

  if (input.note) {
    await VacancyNote.create({ userId, vacancyId: vacancy.id, body: input.note });
  }

  for (const contact of input.contacts ?? []) {
    await VacancyContact.create({ userId, vacancyId: vacancy.id, ...contact });
  }

  return vacancy.id;
};
