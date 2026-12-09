import express, { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../shared/app-error.js';
import { parseBody, parseId, parseInput } from '../../shared/http/request.js';
import { pastDate, text } from '../../shared/schemas.js';
import { getUser } from '../auth/auth.middleware.js';
import { toFileDto } from '../vacancy/vacancy.dto.js';
import { vacancyService } from '../vacancy/vacancy.service.js';
import { FILE_LIST_ATTRIBUTES, VacancyFile } from './file.model.js';

export const MAX_FILE_BYTES = 8 * 1024 * 1024;

// The file's name and type come in headers, its bytes as the body (no multipart parser needed).
const uploadSchema = z.strictObject({
  name: text(255).refine((value) => !/[\\/]/.test(value), 'Must be a file name'),
  contentType: z
    .string()
    .trim()
    .max(120)
    .regex(/^[\w.+-]+\/[\w.+-]+$/)
    .default('application/octet-stream'),
  sentAt: pastDate.optional(),
});

const updateSchema = z
  .strictObject({ name: uploadSchema.shape.name, sentAt: pastDate })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change');

const findFile = async (req: Request, res: Response, withContent = false) => {
  const file = await VacancyFile.findOne({
    where: {
      userId: getUser(res).id,
      vacancyId: parseId(req.params.vacancyId, 'Vacancy'),
      id: parseId(req.params.fileId, 'File'),
    },
    ...(!withContent && { attributes: { exclude: ['content'] } }),
  });

  if (!file) {
    throw new AppError('NOT_FOUND', 'File not found');
  }

  return file;
};

const decodeHeader = (value: string | undefined) => {
  if (value === undefined) {
    return undefined;
  }

  try {
    return decodeURIComponent(value);
  } catch {
    throw new AppError('VALIDATION_ERROR', 'Invalid request', [
      { path: 'name', message: 'Must be URL-encoded' },
    ]);
  }
};

// Mounted before the JSON-only guard: an upload is the only body that is not JSON.
export const fileUploadHandler = [
  express.raw({ type: () => true, limit: MAX_FILE_BYTES }),
  async (req: Request, res: Response) => {
    const userId = getUser(res).id;
    const vacancy = await vacancyService.findOwned(
      userId,
      parseId(req.params.vacancyId, 'Vacancy'),
    );
    const content = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);

    if (content.length === 0) {
      throw new AppError('VALIDATION_ERROR', 'Invalid request', [
        { path: 'file', message: 'Must not be empty' },
      ]);
    }

    const meta = parseInput(uploadSchema, {
      name: decodeHeader(req.get('x-file-name')),
      contentType: req.get('content-type')?.split(';')[0],
      ...(req.get('x-sent-at') && { sentAt: req.get('x-sent-at') }),
    });
    const file = await VacancyFile.create({
      userId,
      vacancyId: vacancy.id,
      name: meta.name,
      contentType: meta.contentType,
      size: content.length,
      content,
      ...(meta.sentAt && { sentAt: meta.sentAt }),
    });
    res.status(201).json({ data: toFileDto(file) });
  },
];

export const fileRouter = Router({ mergeParams: true });

fileRouter.get('/', async (req: Request, res: Response) => {
  const files = await VacancyFile.findAll({
    where: { userId: getUser(res).id, vacancyId: parseId(req.params.vacancyId, 'Vacancy') },
    attributes: [...FILE_LIST_ATTRIBUTES],
    order: [['sentAt', 'DESC']],
  });
  res.json({ data: files.map(toFileDto) });
});

fileRouter.get('/:fileId', async (req: Request, res: Response) => {
  const file = await findFile(req, res, true);
  const ascii = file.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  res.set({
    'content-type': file.contentType,
    'content-length': String(file.size),
    'content-disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, no-store',
  });
  res.send(file.content);
});

fileRouter.patch('/:fileId', async (req: Request, res: Response) => {
  const file = await findFile(req, res);
  res.json({ data: toFileDto(await file.update(parseBody(req, updateSchema))) });
});

fileRouter.delete('/:fileId', async (req: Request, res: Response) => {
  await (await findFile(req, res)).destroy();
  res.status(204).end();
});
