import express, { type Request, type Response, Router } from 'express';
import { AppError } from '../../shared/app-error.js';
import { parseBody, parseId, parseInput } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { toFileDto } from '../vacancy/vacancy.dto.js';
import { FILE_LIST_ATTRIBUTES, VacancyFile } from './file.model.js';
import { fileMetaSchema, fileService, MAX_FILE_BYTES, updateFileSchema } from './file.service.js';

const fileParams = (req: Request, res: Response) => ({
  userId: getUser(res).id,
  vacancyId: parseId(req.params.vacancyId, 'Vacancy'),
  fileId: parseId(req.params.fileId ?? '', 'File'),
});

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
    const meta = parseInput(fileMetaSchema, {
      name: decodeHeader(req.get('x-file-name')),
      contentType: req.get('content-type')?.split(';')[0],
      ...(req.get('x-sent-at') && { sentAt: req.get('x-sent-at') }),
    });
    const file = await fileService.create(
      getUser(res).id,
      parseId(req.params.vacancyId, 'Vacancy'),
      meta,
      Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0),
    );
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
  const { userId, vacancyId, fileId } = fileParams(req, res);
  const file = await fileService.findOwned(userId, vacancyId, fileId, true);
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
  const { userId, vacancyId, fileId } = fileParams(req, res);
  const file = await fileService.update(
    userId,
    vacancyId,
    fileId,
    parseBody(req, updateFileSchema),
  );
  res.json({ data: toFileDto(file) });
});

fileRouter.delete('/:fileId', async (req: Request, res: Response) => {
  const { userId, vacancyId, fileId } = fileParams(req, res);
  await fileService.remove(userId, vacancyId, fileId);
  res.status(204).end();
});
