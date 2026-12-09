import { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../shared/app-error.js';
import { parseInput } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { calendarService } from './calendar.service.js';
import type { CalendarItem } from './calendar.types.js';

const MAX_RANGE_DAYS = 120;

const rangeSchema = z
  .object({
    from: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
    to: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  })
  .refine(
    ({ from, to }) => to > from && to.getTime() - from.getTime() <= MAX_RANGE_DAYS * 86_400_000,
    'Range must be positive and at most 120 days',
  );

const toItemDto = (item: CalendarItem) => ({ ...item, at: item.at.toISOString() });

export const calendarRouter = Router();

calendarRouter.get('/', async (req: Request, res: Response) => {
  const { from, to } = parseInput(rangeSchema, req.query);
  const user = getUser(res);
  const items = await calendarService.items(user.id, user.locale, from, to);
  res.json({ data: items.map(toItemDto), meta: { total: items.length } });
});

calendarRouter.get('/subscription', async (_req: Request, res: Response) => {
  res.json({ data: await calendarService.subscription(getUser(res)) });
});

calendarRouter.post('/subscription', async (_req: Request, res: Response) => {
  res.json({ data: await calendarService.rotate(getUser(res)) });
});

// Fetched by Google or Apple Calendar without a session: the secret in the address is the key.
export const calendarFeedRouter = Router();

calendarFeedRouter.get('/:file', async (req: Request, res: Response) => {
  const match = /^([\w-]{20,64})\.ics$/.exec(String(req.params.file));
  const body = match?.[1] ? await calendarService.feed(match[1]) : null;

  if (body === null) {
    throw new AppError('NOT_FOUND', 'Calendar not found');
  }

  res.set({
    'content-type': 'text/calendar; charset=utf-8',
    'content-disposition': 'inline; filename="jobtrove.ics"',
    'cache-control': 'private, max-age=300',
  });
  res.send(body);
});
