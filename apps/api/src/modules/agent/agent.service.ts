import { Op } from 'sequelize';
import { AppError } from '../../shared/app-error.js';
import { parseInput } from '../../shared/http/request.js';
import { userRepository } from '../auth/user.repository.js';
import { calendarService } from '../calendar/calendar.service.js';
import type { CreateContactInput, UpdateContactInput } from '../contact/contact.schema.js';
import { contactService } from '../contact/contact.service.js';
import { dashboardService } from '../dashboard/dashboard.service.js';
import { fileMetaSchema, fileService, type updateFileSchema } from '../file/file.service.js';
import { noteService } from '../note/note.service.js';
import { searchService } from '../search/search.service.js';
import { VacancyEvent } from '../timeline/timeline.model.js';
import type { CreateEventInput, UpdateEventInput } from '../timeline/timeline.schema.js';
import { timelineService } from '../timeline/timeline.service.js';
import { localeOf } from '../../shared/i18n.js';
import type { z } from 'zod';
import { confirmationCode, isConfirmed } from './agent.confirm.js';
import { stageService, toStageDto } from '../stage/stage.service.js';
import { toContactDto, toEventDto, toFileDto, toNoteDto } from '../vacancy/vacancy.dto.js';
import { importVacancy, stageByKey } from '../vacancy/vacancy.import.js';
import { type VacancyImport, vacancyImportSchema } from '../vacancy/vacancy.import.schema.js';
import { previewLink } from '../vacancy/vacancy.link.js';
import type { LinkPreview } from '../vacancy/vacancy.link.types.js';
import { Vacancy } from '../vacancy/vacancy.model.js';
import type { UpdateVacancyInput } from '../vacancy/vacancy.schema.js';
import { vacancyService } from '../vacancy/vacancy.service.js';
import { toAgentSummaryDto, toAgentVacancyDto } from './agent.dto.js';
import { AGENT_LIMITS, agentRateLimit } from './agent.rate-limit.js';
import type {
  AgentContext,
  AgentFile,
  AgentFromUrl,
  AgentList,
  AgentMove,
  AgentOrder,
  AgentProfile,
} from './agent.types.js';

// What an AI agent can do with a person's search, shared by the REST API and the MCP server.

const stagesOf = async (userId: string) =>
  new Map((await stageService.list(userId)).map((stage) => [stage.id, stage]));

const detail = async (context: AgentContext, id: string) => {
  const [found, stages] = await Promise.all([
    vacancyService.get(context.userId, id),
    stagesOf(context.userId),
  ]);
  return toAgentVacancyDto(found, stages, context);
};

// The same job page is often linked with and without a trailing slash or a #fragment.
const urlVariants = (url: string) => {
  const bare = url.replace(/#.*$/, '').replace(/\/+$/, '');
  return [...new Set([url, bare, `${bare}/`])];
};

// An agent should not add the same vacancy twice: it is told which one is already there.
const refuseSaved = async (context: AgentContext, url: string | null | undefined) => {
  const saved = url
    ? await Vacancy.findOne({
        where: { userId: context.userId, url: { [Op.in]: urlVariants(url) } },
      })
    : null;

  if (saved) {
    throw new AppError('CONFLICT', 'This vacancy is already saved', [
      {
        path: 'url',
        message: `Already saved: id ${saved.id}, ${context.appUrl}/vacancies/${saved.id}`,
      },
    ]);
  }
};

const clip = (value: string | null, max: number) => (value ? value.slice(0, max) : undefined);

const clipList = (values: string[], count: number, max: number) =>
  values
    .map((value) => value.trim().slice(0, max))
    .filter(Boolean)
    .slice(0, count);

// The vacancy as the page states it; nothing the page leaves out is filled in.
const fromPreview = (url: string, preview: LinkPreview) => ({
  url,
  title: clip(preview.title, 200),
  companyName: clip(preview.companyName, 160),
  companyWebsite: preview.companyWebsite ?? undefined,
  location: clip(preview.location, 160),
  workFormat: preview.workFormat ?? undefined,
  salaryMin: preview.salaryMin ?? undefined,
  salaryMax: preview.salaryMax ?? undefined,
  salaryCurrency: preview.salaryCurrency ?? undefined,
  salaryPeriod: preview.salaryPeriod ?? undefined,
  stack: clipList(preview.stack, 40, 40),
  requirements: clipList(preview.requirements, 40, 300),
  description: clip(preview.description, 20_000),
});

// The two steps of every deletion (see agent.confirm.ts): without a code, what would be deleted
// and the code; with the person's yes and the code, the deletion.
const confirmDelete = async (
  context: AgentContext,
  target: string,
  code: string | undefined,
  { describe, remove }: { describe: () => Promise<unknown>; remove: () => Promise<unknown> },
) => {
  if (!context.canDelete) {
    throw new AppError(
      'FORBIDDEN',
      'A personal key cannot delete: the person deletes in the app or through the MCP connector',
    );
  }

  const record = await describe();

  if (!code) {
    return {
      deleted: false,
      willDelete: record,
      confirmation: confirmationCode(context.userId, target),
      instruction:
        'Nothing was deleted. Show the person exactly what would be deleted and ask them to confirm. Only after they explicitly say yes, call this tool again with the same ids and this confirmation (valid 10 minutes). Never confirm on their behalf.',
    };
  }

  if (!isConfirmed(context.userId, target, code)) {
    throw new AppError('VALIDATION_ERROR', 'The confirmation is wrong or expired', [
      {
        path: 'confirmation',
        message: 'Call without confirmation to get a new one, and ask the person again',
      },
    ]);
  }

  await remove();
  return { deleted: true, record };
};

export const agentService = {
  stages: async (context: AgentContext) =>
    (await stageService.list(context.userId)).map((stage) => toStageDto(stage, context.locale)),

  list: async (context: AgentContext, { q, stage, url, limit }: AgentList) => {
    const stageId = stage ? (await stageByKey(context.userId, stage)).id : undefined;
    const [found, stages] = await Promise.all([
      vacancyService.list(context.userId, { q, stageId }),
      stagesOf(context.userId),
    ]);
    const variants = url ? new Set(urlVariants(url)) : undefined;
    const matching = variants ? found.filter((v) => v.url && variants.has(v.url)) : found;
    return {
      vacancies: matching.slice(0, limit).map((v) => toAgentSummaryDto(v, stages, context)),
      total: matching.length,
    };
  },

  get: detail,

  previewLink: (context: AgentContext, url: string) => {
    agentRateLimit.hit(AGENT_LIMITS.fetch, context.limitKey);
    return previewLink(url);
  },

  create: async (context: AgentContext, input: VacancyImport) => {
    await refuseSaved(context, input.vacancy.url);
    return detail(context, await importVacancy(context.userId, input, 'api'));
  },

  // Reads the page the way «Розпізнати» does in the app and saves what it states.
  createFromUrl: async (context: AgentContext, { url, stage, note }: AgentFromUrl) => {
    await refuseSaved(context, url);

    if (stage) {
      await stageByKey(context.userId, stage);
    }

    agentRateLimit.hit(AGENT_LIMITS.fetch, context.limitKey);
    const vacancy = fromPreview(url, await previewLink(url));
    const missing = (['title', 'companyName'] as const).filter((field) => !vacancy[field]);

    if (missing.length > 0) {
      throw new AppError(
        'VALIDATION_ERROR',
        'The page does not state the title or the company: read the page and add the vacancy with its fields',
        missing.map((path) => ({ path, message: 'Not found on the page' })),
      );
    }

    const input = parseInput(vacancyImportSchema, { stage, note, vacancy });
    return detail(context, await importVacancy(context.userId, input, 'api'));
  },

  update: async (context: AgentContext, id: string, input: UpdateVacancyInput) => {
    await vacancyService.update(context.userId, id, input);
    return detail(context, id);
  },

  move: async (context: AgentContext, id: string, { stage, date }: AgentMove) => {
    const { id: stageId } = await stageByKey(context.userId, stage);
    await vacancyService.move(context.userId, id, stageId, date);
    return detail(context, id);
  },

  addNote: async (context: AgentContext, id: string, body: string) =>
    toNoteDto(await noteService.create(context.userId, id, body)),

  updateNote: async (context: AgentContext, vacancyId: string, noteId: string, body: string) =>
    toNoteDto(await noteService.update(context.userId, vacancyId, noteId, body)),

  deleteNote: (context: AgentContext, vacancyId: string, noteId: string, code?: string) =>
    confirmDelete(context, `note:${noteId}`, code, {
      describe: async () => {
        const note = await noteService.findOwned(context.userId, vacancyId, noteId);
        return { kind: 'note', id: note.id, vacancyId, body: note.body };
      },
      remove: () => noteService.remove(context.userId, vacancyId, noteId),
    }),

  addContact: async (context: AgentContext, vacancyId: string, input: CreateContactInput) =>
    toContactDto(await contactService.create(context.userId, vacancyId, input)),

  updateContact: async (
    context: AgentContext,
    vacancyId: string,
    contactId: string,
    input: UpdateContactInput,
  ) => toContactDto(await contactService.update(context.userId, vacancyId, contactId, input)),

  deleteContact: (context: AgentContext, vacancyId: string, contactId: string, code?: string) =>
    confirmDelete(context, `contact:${contactId}`, code, {
      describe: async () => ({
        kind: 'contact',
        vacancyId,
        ...toContactDto(await contactService.findOwned(context.userId, vacancyId, contactId)),
      }),
      remove: () => contactService.remove(context.userId, vacancyId, contactId),
    }),

  addEvent: async (context: AgentContext, vacancyId: string, input: CreateEventInput) =>
    toEventDto(await timelineService.create(context.userId, vacancyId, input)),

  updateEvent: async (
    context: AgentContext,
    vacancyId: string,
    eventId: string,
    input: UpdateEventInput,
  ) => toEventDto(await timelineService.update(context.userId, vacancyId, eventId, input)),

  deleteEvent: (context: AgentContext, vacancyId: string, eventId: string, code?: string) =>
    confirmDelete(context, `event:${eventId}`, code, {
      describe: async () => {
        const event = await VacancyEvent.findOne({
          where: { userId: context.userId, vacancyId, id: eventId },
        });

        if (!event) {
          throw new AppError('NOT_FOUND', 'Event not found');
        }

        if (event.type === 'created' || event.type === 'stage') {
          throw new AppError('FORBIDDEN', 'This event is written by the system');
        }

        return { kind: 'event', ...toEventDto(event) };
      },
      remove: () => timelineService.remove(context.userId, vacancyId, eventId),
    }),

  addFile: async (context: AgentContext, vacancyId: string, input: AgentFile) => {
    const meta = parseInput(fileMetaSchema, {
      name: input.name,
      ...(input.contentType && { contentType: input.contentType }),
      ...(input.sentAt && { sentAt: input.sentAt }),
    });
    const content = Buffer.from(input.contentBase64.replace(/\s/g, ''), 'base64');
    return toFileDto(await fileService.create(context.userId, vacancyId, meta, content));
  },

  updateFile: async (
    context: AgentContext,
    vacancyId: string,
    fileId: string,
    input: z.output<typeof updateFileSchema>,
  ) => toFileDto(await fileService.update(context.userId, vacancyId, fileId, input)),

  deleteFile: (context: AgentContext, vacancyId: string, fileId: string, code?: string) =>
    confirmDelete(context, `file:${fileId}`, code, {
      describe: async () => ({
        kind: 'file',
        ...toFileDto(await fileService.findOwned(context.userId, vacancyId, fileId)),
      }),
      remove: () => fileService.remove(context.userId, vacancyId, fileId),
    }),

  deleteVacancy: (context: AgentContext, id: string, code?: string) =>
    confirmDelete(context, `vacancy:${id}`, code, {
      describe: async () => {
        const { vacancy, events, notes, contacts, files } = await vacancyService.get(
          context.userId,
          id,
        );
        return {
          kind: 'vacancy',
          id: vacancy.id,
          title: vacancy.title,
          company: vacancy.company?.name ?? null,
          appUrl: `${context.appUrl}/vacancies/${vacancy.id}`,
          // Everything that goes with it.
          alsoDeletes: {
            events: events.length,
            notes: notes.length,
            contacts: contacts.length,
            files: files.length,
          },
        };
      },
      remove: () => vacancyService.remove(context.userId, id),
    }),

  // A board column in the order given (the person's own order of cards).
  order: async (context: AgentContext, { stage, ids }: AgentOrder) => {
    const { id: stageId } = await stageByKey(context.userId, stage);
    await vacancyService.order(context.userId, stageId, ids);
    return agentService.list(context, { stage, limit: 200 });
  },

  renameStage: async (context: AgentContext, key: string, name: string | null) => {
    const stage = await stageByKey(context.userId, key);
    return toStageDto(
      await stageService.rename(context.userId, stage.id, { name }),
      context.locale,
    );
  },

  overview: async (context: AgentContext) => {
    const user = await userRepository.findById(context.userId);
    const [data, stages] = await Promise.all([
      dashboardService.get(context.userId, user?.weeklyGoal ?? 10),
      stagesOf(context.userId),
    ]);
    // Stages by key, as everywhere else in the agent tools.
    const byKey = (value: unknown): unknown => {
      if (Array.isArray(value)) {
        return value.map(byKey);
      }

      if (value === null || typeof value !== 'object' || value instanceof Date) {
        return value;
      }

      return Object.fromEntries(
        Object.entries(value).map(([key, item]) =>
          key === 'stageId' && typeof item === 'string'
            ? ['stage', stages.get(item)?.key ?? item]
            : [key, byKey(item)],
        ),
      );
    };
    return byKey(data);
  },

  calendar: async (context: AgentContext, from: string, to: string) => {
    const [items, stages] = await Promise.all([
      calendarService.items(context.userId, context.locale, new Date(from), new Date(to)),
      stagesOf(context.userId),
    ]);
    return items.map(({ stageId, ...item }) => ({
      ...item,
      stage: stages.get(stageId)?.key ?? null,
      appUrl: `${context.appUrl}/vacancies/${item.vacancyId}`,
    }));
  },

  search: async (context: AgentContext, q: string) =>
    (await searchService.search(context.userId, q)).map((hit) => ({
      ...hit,
      appUrl: `${context.appUrl}/vacancies/${hit.vacancyId}`,
    })),

  profile: async (context: AgentContext) => {
    const user = await userRepository.findById(context.userId);

    if (!user) {
      throw new AppError('NOT_FOUND', 'User not found');
    }

    return {
      name: user.name,
      headline: user.headline,
      weeklyGoal: user.weeklyGoal,
      language: localeOf(user.locale),
    };
  },

  updateProfile: async (context: AgentContext, input: AgentProfile) => {
    const user = await userRepository.findById(context.userId);

    if (!user) {
      throw new AppError('NOT_FOUND', 'User not found');
    }

    await userRepository.update(user, input);
    return agentService.profile(context);
  },
};
