import { type Request, type Response, Router } from 'express';
import { parseBody, parseId } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { toNoteDto } from '../vacancy/vacancy.dto.js';
import { noteSchema, noteService } from './note.service.js';

const ids = (req: Request) => ({
  vacancyId: parseId(req.params.vacancyId, 'Vacancy'),
  noteId: parseId(req.params.noteId ?? '', 'Note'),
});

export const noteRouter = Router({ mergeParams: true });

noteRouter.post('/', async (req: Request, res: Response) => {
  const { body } = parseBody(req, noteSchema);
  const note = await noteService.create(
    getUser(res).id,
    parseId(req.params.vacancyId, 'Vacancy'),
    body,
  );
  res.status(201).json({ data: toNoteDto(note) });
});

noteRouter.patch('/:noteId', async (req: Request, res: Response) => {
  const { vacancyId, noteId } = ids(req);
  const { body } = parseBody(req, noteSchema);
  res.json({ data: toNoteDto(await noteService.update(getUser(res).id, vacancyId, noteId, body)) });
});

noteRouter.delete('/:noteId', async (req: Request, res: Response) => {
  const { vacancyId, noteId } = ids(req);
  await noteService.remove(getUser(res).id, vacancyId, noteId);
  res.status(204).end();
});
