import { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../shared/app-error.js';
import { parseBody, parseId } from '../../shared/http/request.js';
import { multilineText } from '../../shared/schemas.js';
import { getUser } from '../auth/auth.middleware.js';
import { toNoteDto } from '../vacancy/vacancy.dto.js';
import { vacancyService } from '../vacancy/vacancy.service.js';
import { VacancyNote } from './note.model.js';

const noteSchema = z.strictObject({ body: multilineText(20_000) });

const findNote = async (req: Request, res: Response) => {
  const note = await VacancyNote.findOne({
    where: {
      userId: getUser(res).id,
      vacancyId: parseId(req.params.vacancyId, 'Vacancy'),
      id: parseId(req.params.noteId, 'Note'),
    },
  });

  if (!note) {
    throw new AppError('NOT_FOUND', 'Note not found');
  }

  return note;
};

export const noteRouter = Router({ mergeParams: true });

noteRouter.post('/', async (req: Request, res: Response) => {
  const userId = getUser(res).id;
  const vacancy = await vacancyService.findOwned(userId, parseId(req.params.vacancyId, 'Vacancy'));
  const note = await VacancyNote.create({
    userId,
    vacancyId: vacancy.id,
    ...parseBody(req, noteSchema),
  });
  res.status(201).json({ data: toNoteDto(note) });
});

noteRouter.patch('/:noteId', async (req: Request, res: Response) => {
  const note = await findNote(req, res);
  res.json({ data: toNoteDto(await note.update(parseBody(req, noteSchema))) });
});

noteRouter.delete('/:noteId', async (req: Request, res: Response) => {
  await (await findNote(req, res)).destroy();
  res.status(204).end();
});
