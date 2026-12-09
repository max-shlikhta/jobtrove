import type { Request, Response } from 'express';
import { z } from 'zod';
import { parseBody } from '../../shared/http/request.js';
import { translate } from '../../shared/i18n.js';
import { getUser } from '../auth/auth.middleware.js';
import { telegramService } from './telegram.service.js';

const tokenSchema = z.strictObject({
  token: z
    .string()
    .trim()
    .regex(/^\d{5,15}:[\w-]{30,60}$/, 'A token from @BotFather'),
});

export const telegramController = {
  status: (_req: Request, res: Response) => {
    res.json({ data: telegramService.status(getUser(res)) });
  },

  saveToken: async (req: Request, res: Response) => {
    const { token } = parseBody(req, tokenSchema);
    res.json({ data: await telegramService.saveToken(getUser(res), token) });
  },

  connect: async (_req: Request, res: Response) => {
    res.json({ data: await telegramService.connect(getUser(res)) });
  },

  test: async (_req: Request, res: Response) => {
    const user = getUser(res);
    await telegramService.send(user, translate(user.locale, 'server.telegram.test'));
    res.status(204).end();
  },

  remove: async (_req: Request, res: Response) => {
    res.json({ data: await telegramService.remove(getUser(res)) });
  },
};
