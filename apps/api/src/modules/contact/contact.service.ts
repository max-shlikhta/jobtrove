import { AppError } from '../../shared/app-error.js';
import { vacancyService } from '../vacancy/vacancy.service.js';
import { VacancyContact } from './contact.model.js';
import type { CreateContactInput, UpdateContactInput } from './contact.schema.js';

const findOwned = async (userId: string, vacancyId: string, id: string) => {
  const contact = await VacancyContact.findOne({ where: { userId, vacancyId, id } });

  if (!contact) {
    throw new AppError('NOT_FOUND', 'Contact not found');
  }

  return contact;
};

// The people on the other side of one vacancy, shared by the app and AI agents.
export const contactService = {
  findOwned,

  create: async (userId: string, vacancyId: string, input: CreateContactInput) => {
    const vacancy = await vacancyService.findOwned(userId, vacancyId);
    return VacancyContact.create({ userId, vacancyId: vacancy.id, ...input });
  },

  update: async (userId: string, vacancyId: string, id: string, input: UpdateContactInput) =>
    (await findOwned(userId, vacancyId, id)).update(input),

  remove: async (userId: string, vacancyId: string, id: string) => {
    await (await findOwned(userId, vacancyId, id)).destroy();
  },
};
