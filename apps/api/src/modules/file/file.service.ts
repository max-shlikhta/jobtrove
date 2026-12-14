import { z } from 'zod';
import { AppError } from '../../shared/app-error.js';
import { pastDate, text } from '../../shared/schemas.js';
import { vacancyService } from '../vacancy/vacancy.service.js';
import { VacancyFile } from './file.model.js';

export const MAX_FILE_BYTES = 8 * 1024 * 1024;

export const fileMetaSchema = z.strictObject({
  name: text(255).refine((value) => !/[\\/]/.test(value), 'Must be a file name'),
  contentType: z
    .string()
    .trim()
    .max(120)
    .regex(/^[\w.+-]+\/[\w.+-]+$/)
    .default('application/octet-stream'),
  sentAt: pastDate.optional(),
});

export const updateFileSchema = z
  .strictObject({ name: fileMetaSchema.shape.name, sentAt: pastDate })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change');

const findOwned = async (userId: string, vacancyId: string, id: string, withContent = false) => {
  const file = await VacancyFile.findOne({
    where: { userId, vacancyId, id },
    ...(!withContent && { attributes: { exclude: ['content'] } }),
  });

  if (!file) {
    throw new AppError('NOT_FOUND', 'File not found');
  }

  return file;
};

// What was sent to a company, shared by the app and AI agents.
export const fileService = {
  findOwned,

  create: async (
    userId: string,
    vacancyId: string,
    meta: z.output<typeof fileMetaSchema>,
    content: Buffer,
  ) => {
    const vacancy = await vacancyService.findOwned(userId, vacancyId);

    // Only raw bytes are a file: a parsed body (a string, an array) never is.
    if (!(content instanceof Buffer) || Array.isArray(content) || content.length === 0) {
      throw new AppError('VALIDATION_ERROR', 'Invalid request', [
        { path: 'file', message: 'Must not be empty' },
      ]);
    }

    if (content.length > MAX_FILE_BYTES) {
      throw new AppError('VALIDATION_ERROR', 'Invalid request', [
        { path: 'file', message: `Must be at most ${String(MAX_FILE_BYTES)} bytes` },
      ]);
    }

    return VacancyFile.create({
      userId,
      vacancyId: vacancy.id,
      name: meta.name,
      contentType: meta.contentType,
      size: content.length,
      content,
      ...(meta.sentAt && { sentAt: meta.sentAt }),
    });
  },

  update: async (
    userId: string,
    vacancyId: string,
    id: string,
    input: z.output<typeof updateFileSchema>,
  ) => (await findOwned(userId, vacancyId, id)).update(input),

  remove: async (userId: string, vacancyId: string, id: string) => {
    await (await findOwned(userId, vacancyId, id)).destroy();
  },
};
