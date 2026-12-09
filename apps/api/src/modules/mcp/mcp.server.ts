import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { AppError } from '../../shared/app-error.js';
import { PRODUCT_NAME, PRODUCT_SLUG } from '../../shared/product.js';
import { uuid } from '../../shared/schemas.js';
import {
  agentFromUrlSchema,
  agentLinkSchema,
  agentListSchema,
  agentMoveSchema,
} from '../agent/agent.schema.js';
import { agentService } from '../agent/agent.service.js';
import type { AgentContext } from '../agent/agent.types.js';
import { vacancyImportSchema } from '../vacancy/vacancy.import.schema.js';
import { updateVacancySchema } from '../vacancy/vacancy.schema.js';
import { multilineText } from '../../shared/schemas.js';

const INSTRUCTIONS = `${PRODUCT_NAME} is the person's job-search tracker: vacancies move through stages (saved, applied, screening, technical, test_task, final, offer, rejected, archived).
- To add a vacancy from a link: search_vacancies with url first, so it is not added twice; then add_vacancy_from_url. If that fails (the page cannot be read or does not name the title or company), read the page yourself and call add_vacancy with the fields it states.
- Write only what the job page or the person says; leave out what neither states. Shorten the description to the point.
- nextStep is a real task in the person's language (e.g. "Підготуватися до скринінгу"), never "Apply": applying is the stage "applied". Never suggest tailoring the CV to a vacancy.
- When the person says they applied or moved on earlier, give the real dates (savedAt, stageHistory, or date on move_vacancy); ask for them if not given.
- Nothing can be deleted through these tools.
- After each change, tell the person briefly what was done and give the vacancy's appUrl.`;

const asText = (data: unknown): CallToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
});

// A refused request goes back to the agent as a tool error it can read and act on.
const run = async (task: () => Promise<unknown>): Promise<CallToolResult> => {
  try {
    return asText(await task());
  } catch (error) {
    if (error instanceof AppError) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              code: error.code,
              message: error.message,
              details: error.details,
            }),
          },
        ],
      };
    }

    throw error;
  }
};

const byId = z.strictObject({ id: uuid.describe('The vacancy id') });
const READ = { readOnlyHint: true, openWorldHint: false } as const;
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const;

// One server per request: it knows whose search it works on and nothing else.
export const createMcpServer = (context: AgentContext) => {
  const server = new McpServer(
    { name: PRODUCT_SLUG, title: PRODUCT_NAME, version: '1.0.0' },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    'list_stages',
    {
      title: 'List stages',
      description: `The stages of the ${PRODUCT_NAME} pipeline in order, with the keys the other tools take.`,
      annotations: READ,
    },
    () => run(() => agentService.stages(context)),
  );

  server.registerTool(
    'search_vacancies',
    {
      title: 'Search vacancies',
      description:
        'Find vacancies by a word from the title, company or stack (q), by stage key, or by the job page link (url) to learn whether it is saved already. Gives summaries with stage and appUrl.',
      inputSchema: agentListSchema,
      annotations: READ,
    },
    (input) => run(() => agentService.list(context, input)),
  );

  server.registerTool(
    'get_vacancy',
    {
      title: 'Get a vacancy',
      description: 'One vacancy in full: fields, timeline, notes, contacts and files.',
      inputSchema: byId,
      annotations: READ,
    },
    ({ id }) => run(() => agentService.get(context, id)),
  );

  server.registerTool(
    'preview_link',
    {
      title: 'Read a job page',
      description:
        'What a job page states about itself (title, company, salary, stack…). Saves nothing.',
      inputSchema: agentLinkSchema,
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    ({ url }) => run(() => agentService.previewLink(context, url)),
  );

  server.registerTool(
    'add_vacancy_from_url',
    {
      title: 'Add a vacancy by its link',
      description: `${PRODUCT_NAME} reads the job page itself and saves what it states. Refused when the link is saved already. stage is a stage key (the first stage when left out).`,
      inputSchema: agentFromUrlSchema,
      annotations: { ...WRITE, openWorldHint: true },
    },
    (input) => run(() => agentService.createFromUrl(context, input)),
  );

  server.registerTool(
    'add_vacancy',
    {
      title: 'Add a vacancy with its fields',
      description:
        'Add a vacancy with the fields read from its page. Only vacancy.title and vacancy.companyName are required. For an application made earlier, give savedAt and stageHistory (oldest first, YYYY-MM-DD); the last entry is where it stands now.',
      inputSchema: vacancyImportSchema,
      annotations: WRITE,
    },
    (input) => run(() => agentService.create(context, input)),
  );

  server.registerTool(
    'update_vacancy',
    {
      title: 'Change a vacancy',
      description:
        'Change some fields of a vacancy (next step, salary, priority, description…). The stage changes through move_vacancy.',
      inputSchema: z.strictObject({ id: uuid, changes: updateVacancySchema }),
      annotations: { ...WRITE, idempotentHint: true },
    },
    ({ id, changes }) => run(() => agentService.update(context, id, changes)),
  );

  server.registerTool(
    'move_vacancy',
    {
      title: 'Move a vacancy to a stage',
      description:
        'Move a vacancy to another stage by its key; date is when it really happened (YYYY-MM-DD, now when left out, never in the future).',
      inputSchema: z.strictObject({ id: uuid, ...agentMoveSchema.shape }),
      annotations: WRITE,
    },
    ({ id, stage, date }) => run(() => agentService.move(context, id, { stage, date })),
  );

  server.registerTool(
    'add_note',
    {
      title: 'Add a note',
      description: 'Add a note to a vacancy.',
      inputSchema: z.strictObject({ id: uuid, body: multilineText(20_000) }),
      annotations: WRITE,
    },
    ({ id, body }) => run(() => agentService.addNote(context, id, body)),
  );

  return server;
};
