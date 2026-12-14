import { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import { parseBody, parseId } from '../../shared/http/request.js';
import { translate } from '../../shared/i18n.js';
import { text } from '../../shared/schemas.js';
import { getUser } from '../auth/auth.middleware.js';
import { apiTokenService, KEY_LIFETIMES, toApiTokenDto } from './api-token.service.js';

// The name only tells keys apart in the list; a key made with one click gets a plain one.
// lifetimeMinutes: how long the key works, one of KEY_LIFETIMES (an hour when left out).
const createSchema = z.strictObject({
  name: text(60).optional(),
  lifetimeMinutes: z
    .number()
    .int()
    .refine((value) => (KEY_LIFETIMES as readonly number[]).includes(value), 'Unknown lifetime')
    .optional(),
});

// The person's own keys, managed from the profile with their session (never with a key).
export const apiTokenRouter = Router();

apiTokenRouter.get('/', async (_req: Request, res: Response) => {
  const tokens = await apiTokenService.list(getUser(res).id);
  res.json({ data: tokens.map(toApiTokenDto), meta: { total: tokens.length } });
});

apiTokenRouter.post('/', async (req: Request, res: Response) => {
  const { name, lifetimeMinutes } = parseBody(req, createSchema);
  const user = getUser(res);
  res.status(201).json({
    data: await apiTokenService.create(
      user.id,
      name ?? translate(user.locale, 'server.apiToken.defaultName'),
      lifetimeMinutes,
    ),
  });
});

apiTokenRouter.delete('/:tokenId', async (req: Request, res: Response) => {
  await apiTokenService.revoke(getUser(res).id, parseId(req.params.tokenId, 'Key'));
  res.status(204).end();
});
