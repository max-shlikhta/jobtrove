import { z } from 'zod';
import { AppError } from '../../shared/app-error.js';
import { multilineText } from '../../shared/schemas.js';
import { vacancyService } from '../vacancy/vacancy.service.js';
import { VacancyNote } from './note.model.js';

export const noteSchema = z.strictObject({ body: multilineText(20_000) });

const findOwned = async (userId: string, vacancyId: string, id: string) => {
  const note = await VacancyNote.findOne({ where: { userId, vacancyId, id } });

  if (!note) {
    throw new AppError('NOT_FOUND', 'Note not found');
  }

  return note;
};

// Notes on one vacancy, shared by the app and AI agents.
export const noteService = {
  findOwned,

  create: async (userId: string, vacancyId: string, body: string) => {
    const vacancy = await vacancyService.findOwned(userId, vacancyId);
    return VacancyNote.create({ userId, vacancyId: vacancy.id, body });
  },

  update: async (userId: string, vacancyId: string, id: string, body: string) =>
    (await findOwned(userId, vacancyId, id)).update({ body }),

  remove: async (userId: string, vacancyId: string, id: string) => {
    await (await findOwned(userId, vacancyId, id)).destroy();
  },
};
