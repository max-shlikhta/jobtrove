import { Op } from 'sequelize';
import { AppError } from '../../shared/app-error.js';
import { parseInput } from '../../shared/http/request.js';
import { VacancyNote } from '../note/note.model.js';
import { stageService, toStageDto } from '../stage/stage.service.js';
import { toNoteDto } from '../vacancy/vacancy.dto.js';
import { importVacancy, stageByKey } from '../vacancy/vacancy.import.js';
import { type VacancyImport, vacancyImportSchema } from '../vacancy/vacancy.import.schema.js';
import { previewLink } from '../vacancy/vacancy.link.js';
import type { LinkPreview } from '../vacancy/vacancy.link.types.js';
import { Vacancy } from '../vacancy/vacancy.model.js';
import type { UpdateVacancyInput } from '../vacancy/vacancy.schema.js';
import { vacancyService } from '../vacancy/vacancy.service.js';
import { toAgentSummaryDto, toAgentVacancyDto } from './agent.dto.js';
import { AGENT_LIMITS, agentRateLimit } from './agent.rate-limit.js';
import type { AgentContext, AgentFromUrl, AgentList, AgentMove } from './agent.types.js';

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

  addNote: async (context: AgentContext, id: string, body: string) => {
    const vacancy = await vacancyService.findOwned(context.userId, id);
    return toNoteDto(
      await VacancyNote.create({ userId: context.userId, vacancyId: vacancy.id, body }),
    );
  },
};
