import type { Request, Response } from 'express';
import { appUrlFor } from '../../shared/http/app-url.js';
import { parseBody, parseId, parseInput } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { vacancyImportSchema } from '../vacancy/vacancy.import.schema.js';
import { updateVacancySchema } from '../vacancy/vacancy.schema.js';
import {
  agentFromUrlSchema,
  agentLinkSchema,
  agentListSchema,
  agentMoveSchema,
  agentNoteSchema,
} from './agent.schema.js';
import { agentService } from './agent.service.js';
import { localeOf } from '../../shared/i18n.js';
import type { AgentContext } from './agent.types.js';

const vacancyId = (req: Request) => parseId(req.params.vacancyId, 'Vacancy');

const contextOf = (req: Request, res: Response): AgentContext => ({
  userId: getUser(res).id,
  appUrl: appUrlFor(req),
  limitKey: res.locals.apiToken?.id ?? getUser(res).id,
  locale: getUser(res).locale,
});

export const agentController = {
  me: (_req: Request, res: Response) => {
    const user = getUser(res);
    res.json({
      data: {
        name: user.name,
        email: user.email,
        // The person's language: write next steps and notes in it.
        language: localeOf(user.locale),
        key: res.locals.apiToken ? { name: res.locals.apiToken.name } : null,
      },
    });
  },

  stages: async (req: Request, res: Response) => {
    const stages = await agentService.stages(contextOf(req, res));
    res.json({ data: stages, meta: { total: stages.length } });
  },

  list: async (req: Request, res: Response) => {
    const { vacancies, total } = await agentService.list(
      contextOf(req, res),
      parseInput(agentListSchema, req.query),
    );
    res.json({ data: vacancies, meta: { total } });
  },

  get: async (req: Request, res: Response) => {
    res.json({ data: await agentService.get(contextOf(req, res), vacancyId(req)) });
  },

  previewLink: async (req: Request, res: Response) => {
    const { url } = parseBody(req, agentLinkSchema);
    res.json({ data: await agentService.previewLink(contextOf(req, res), url) });
  },

  create: async (req: Request, res: Response) => {
    const input = parseBody(req, vacancyImportSchema);
    res.status(201).json({ data: await agentService.create(contextOf(req, res), input) });
  },

  createFromUrl: async (req: Request, res: Response) => {
    const input = parseBody(req, agentFromUrlSchema);
    res.status(201).json({ data: await agentService.createFromUrl(contextOf(req, res), input) });
  },

  update: async (req: Request, res: Response) => {
    const input = parseBody(req, updateVacancySchema);
    res.json({ data: await agentService.update(contextOf(req, res), vacancyId(req), input) });
  },

  move: async (req: Request, res: Response) => {
    const input = parseBody(req, agentMoveSchema);
    res.json({ data: await agentService.move(contextOf(req, res), vacancyId(req), input) });
  },

  addNote: async (req: Request, res: Response) => {
    const { body } = parseBody(req, agentNoteSchema);
    res
      .status(201)
      .json({ data: await agentService.addNote(contextOf(req, res), vacancyId(req), body) });
  },
};
