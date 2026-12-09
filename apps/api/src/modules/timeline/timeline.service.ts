import type { Transaction } from 'sequelize';
import type { z } from 'zod';
import { sequelize } from '../../database/sequelize.js';
import { AppError } from '../../shared/app-error.js';
import { isNotFuture } from '../../shared/time.js';
import { vacancyService } from '../vacancy/vacancy.service.js';
import { VacancyEvent } from './timeline.model.js';
import type { createEventSchema, updateEventSchema } from './timeline.schema.js';

const findOwned = async (
  userId: string,
  vacancyId: string,
  id: string,
  transaction: Transaction,
) => {
  const event = await VacancyEvent.findOne({
    where: { userId, vacancyId, id },
    transaction,
    lock: true,
  });

  if (!event) {
    throw new AppError('NOT_FOUND', 'Event not found');
  }

  return event;
};

const isSystem = (event: VacancyEvent) => event.type === 'created' || event.type === 'stage';

// What the system wrote (added, moved) keeps its kind and text; only its date may be corrected,
// to the day it really happened, never into the future.
const assertEditable = (event: VacancyEvent, input?: z.output<typeof updateEventSchema>) => {
  if (!isSystem(event)) {
    return;
  }

  if (!input || Object.keys(input).some((key) => key !== 'occurredAt')) {
    throw new AppError('FORBIDDEN', 'Only the date of this event can be changed');
  }

  if (input.occurredAt && !isNotFuture(input.occurredAt)) {
    throw new AppError('VALIDATION_ERROR', 'Invalid request', [
      { path: 'occurredAt', message: 'Must not be in the future' },
    ]);
  }
};

export const timelineService = {
  create: (userId: string, vacancyId: string, input: z.output<typeof createEventSchema>) =>
    sequelize.transaction(async (transaction) => {
      const vacancy = await vacancyService.findOwned(userId, vacancyId, transaction);
      const event = await VacancyEvent.create({ ...input, userId, vacancyId }, { transaction });
      await vacancyService.syncDates(vacancy, transaction);
      return event;
    }),

  update: async (
    userId: string,
    vacancyId: string,
    id: string,
    input: z.output<typeof updateEventSchema>,
  ) =>
    sequelize.transaction(async (transaction) => {
      const vacancy = await vacancyService.findOwned(userId, vacancyId, transaction);
      const event = await findOwned(userId, vacancyId, id, transaction);
      assertEditable(event, input);
      await event.update(input, { transaction });
      await vacancyService.syncDates(vacancy, transaction);
      return event;
    }),

  remove: (userId: string, vacancyId: string, id: string) =>
    sequelize.transaction(async (transaction) => {
      const vacancy = await vacancyService.findOwned(userId, vacancyId, transaction);
      const event = await findOwned(userId, vacancyId, id, transaction);

      if (isSystem(event)) {
        throw new AppError('FORBIDDEN', 'This event is written by the system');
      }

      await event.destroy({ transaction });
      await vacancyService.syncDates(vacancy, transaction);
    }),
};
