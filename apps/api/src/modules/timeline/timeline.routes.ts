import { type Request, type Response, Router } from 'express';
import { parseBody, parseId } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { toEventDto } from '../vacancy/vacancy.dto.js';
import { createEventSchema, updateEventSchema } from './timeline.schema.js';
import { timelineService } from './timeline.service.js';

const ids = (req: Request) => ({
  vacancyId: parseId(req.params.vacancyId, 'Vacancy'),
  eventId: parseId(req.params.eventId ?? '', 'Event'),
});

export const timelineRouter = Router({ mergeParams: true });

timelineRouter.post('/', async (req: Request, res: Response) => {
  const event = await timelineService.create(
    getUser(res).id,
    parseId(req.params.vacancyId, 'Vacancy'),
    parseBody(req, createEventSchema),
  );
  res.status(201).json({ data: toEventDto(event) });
});

timelineRouter.patch('/:eventId', async (req: Request, res: Response) => {
  const { vacancyId, eventId } = ids(req);
  const event = await timelineService.update(
    getUser(res).id,
    vacancyId,
    eventId,
    parseBody(req, updateEventSchema),
  );
  res.json({ data: toEventDto(event) });
});

timelineRouter.delete('/:eventId', async (req: Request, res: Response) => {
  const { vacancyId, eventId } = ids(req);
  await timelineService.remove(getUser(res).id, vacancyId, eventId);
  res.status(204).end();
});
