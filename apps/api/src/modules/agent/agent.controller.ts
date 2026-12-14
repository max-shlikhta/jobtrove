import type { Request, Response } from 'express';
import { appUrlFor } from '../../shared/http/app-url.js';
import { parseBody, parseId, parseInput } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { createContactSchema, updateContactSchema } from '../contact/contact.schema.js';
import { updateFileSchema } from '../file/file.service.js';
import { createEventSchema, updateEventSchema } from '../timeline/timeline.schema.js';
import { vacancyImportSchema } from '../vacancy/vacancy.import.schema.js';
import { updateVacancySchema } from '../vacancy/vacancy.schema.js';
import {
  agentCalendarSchema,
  agentFileSchema,
  agentFromUrlSchema,
  agentLinkSchema,
  agentListSchema,
  agentMoveSchema,
  agentNoteSchema,
  agentOrderIdsSchema,
  agentProfileSchema,
  agentRenameSchema,
  agentSearchSchema,
} from './agent.schema.js';
import { agentService } from './agent.service.js';
import { localeOf } from '../../shared/i18n.js';
import type { AgentContext } from './agent.types.js';

const vacancyId = (req: Request) => parseId(req.params.vacancyId, 'Vacancy');
const childId = (req: Request, name: string, resource: string) =>
  parseId(req.params[name], resource);

// How long the key has left, so the agent can warn the person before it stops working.
const keyOf = (res: Response) => {
  const token = res.locals.apiToken;

  if (!token) {
    return null;
  }

  const expiresAt: Date | null = token.expiresAt;
  return {
    name: token.name,
    expiresAt,
    expiresInMinutes: expiresAt
      ? Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 60_000))
      : null,
  };
};

const contextOf = (req: Request, res: Response): AgentContext => ({
  userId: getUser(res).id,
  appUrl: appUrlFor(req),
  limitKey: res.locals.apiToken?.id ?? getUser(res).id,
  locale: getUser(res).locale,
  canDelete: false,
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
        key: keyOf(res),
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

  updateNote: async (req: Request, res: Response) => {
    const { body } = parseBody(req, agentNoteSchema);
    res.json({
      data: await agentService.updateNote(
        contextOf(req, res),
        vacancyId(req),
        childId(req, 'noteId', 'Note'),
        body,
      ),
    });
  },

  addContact: async (req: Request, res: Response) => {
    const input = parseBody(req, createContactSchema);
    res
      .status(201)
      .json({ data: await agentService.addContact(contextOf(req, res), vacancyId(req), input) });
  },

  updateContact: async (req: Request, res: Response) => {
    const input = parseBody(req, updateContactSchema);
    res.json({
      data: await agentService.updateContact(
        contextOf(req, res),
        vacancyId(req),
        childId(req, 'contactId', 'Contact'),
        input,
      ),
    });
  },

  addEvent: async (req: Request, res: Response) => {
    const input = parseBody(req, createEventSchema);
    res
      .status(201)
      .json({ data: await agentService.addEvent(contextOf(req, res), vacancyId(req), input) });
  },

  updateEvent: async (req: Request, res: Response) => {
    const input = parseBody(req, updateEventSchema);
    res.json({
      data: await agentService.updateEvent(
        contextOf(req, res),
        vacancyId(req),
        childId(req, 'eventId', 'Event'),
        input,
      ),
    });
  },

  addFile: async (req: Request, res: Response) => {
    const input = parseBody(req, agentFileSchema);
    res
      .status(201)
      .json({ data: await agentService.addFile(contextOf(req, res), vacancyId(req), input) });
  },

  updateFile: async (req: Request, res: Response) => {
    const input = parseBody(req, updateFileSchema);
    res.json({
      data: await agentService.updateFile(
        contextOf(req, res),
        vacancyId(req),
        childId(req, 'fileId', 'File'),
        input,
      ),
    });
  },

  order: async (req: Request, res: Response) => {
    const { ids } = parseBody(req, agentOrderIdsSchema);
    const stage = String(req.params.stage);
    const { vacancies, total } = await agentService.order(contextOf(req, res), { stage, ids });
    res.json({ data: vacancies, meta: { total } });
  },

  renameStage: async (req: Request, res: Response) => {
    const { name } = parseBody(req, agentRenameSchema);
    res.json({
      data: await agentService.renameStage(contextOf(req, res), String(req.params.stage), name),
    });
  },

  overview: async (req: Request, res: Response) => {
    res.json({ data: await agentService.overview(contextOf(req, res)) });
  },

  calendar: async (req: Request, res: Response) => {
    const { from, to } = parseInput(agentCalendarSchema, req.query);
    const items = await agentService.calendar(contextOf(req, res), from, to);
    res.json({ data: items, meta: { total: items.length } });
  },

  search: async (req: Request, res: Response) => {
    const { q } = parseInput(agentSearchSchema, req.query);
    const hits = await agentService.search(contextOf(req, res), q);
    res.json({ data: hits, meta: { total: hits.length } });
  },

  profile: async (req: Request, res: Response) => {
    res.json({ data: await agentService.profile(contextOf(req, res)) });
  },

  updateProfile: async (req: Request, res: Response) => {
    const input = parseBody(req, agentProfileSchema);
    res.json({ data: await agentService.updateProfile(contextOf(req, res), input) });
  },
};
