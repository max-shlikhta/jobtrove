import { z } from 'zod';
import { vacancyImportSchema } from '../vacancy/vacancy.import.schema.js';
import { updateVacancySchema } from '../vacancy/vacancy.schema.js';
import {
  agentFromUrlSchema,
  agentLinkSchema,
  agentMoveSchema,
  agentNoteSchema,
} from './agent.schema.js';

// Request bodies come from the same Zod schemas the API checks, so the description cannot drift
// from what is accepted; responses are described in words.
// Zod spells a date out as a long regular expression; its format says the same to a reader.
const withoutDatePatterns = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(withoutDatePatterns);
  }

  if (typeof value !== 'object' || value === null) {
    return value;
  }

  const entries = Object.entries(value).filter(
    ([key]) => !(key === 'pattern' && 'format' in value),
  );
  return Object.fromEntries(entries.map(([key, item]) => [key, withoutDatePatterns(item)]));
};

const bodySchema = (schema: z.ZodType) => {
  const json: Record<string, unknown> = {
    ...z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }),
  };
  // The dialect is OpenAPI's own; a nested $schema only confuses some readers.
  delete json.$schema;
  return withoutDatePatterns(json);
};

const jsonBody = (schema: z.ZodType) => ({
  required: true,
  content: { 'application/json': { schema: bodySchema(schema) } },
});

const ok = (description: string) => ({
  description,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: { data: {}, meta: { type: 'object' } },
      },
    },
  },
});

const error = { $ref: '#/components/responses/Error' };

const errors = {
  '400': error,
  '401': error,
  '404': error,
  '409': error,
  '429': error,
};

const idParameter = {
  name: 'vacancyId',
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
};

export const agentOpenApi = (serverUrl: string) => ({
  openapi: '3.1.0',
  info: {
    title: 'Jobtrove agent API',
    version: '1.0.0',
    description: [
      "Read and update one person's job search in Jobtrove: vacancies, their stages, notes.",
      'Sign every request with the personal key from Profile > Integrations:',
      '`Authorization: Bearer ofl_…`. JSON in, JSON out: `{ data }`, lists `{ data, meta }`,',
      'errors `{ error: { code, message, details? } }`.',
      'Before adding a vacancy, check `GET /vacancies?url=` so it is not added twice.',
      'Write only what the job page states; leave out what it does not say.',
      'Limits: 120 requests a minute, 20 of them may open outside pages.',
    ].join(' '),
  },
  servers: [{ url: serverUrl }],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } },
    responses: {
      Error: {
        description: 'The request was refused',
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: {
                error: {
                  type: 'object',
                  properties: {
                    code: { type: 'string' },
                    message: { type: 'string' },
                    details: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: { path: { type: 'string' }, message: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  paths: {
    '/me': {
      get: {
        operationId: 'getMe',
        summary: 'Whose account the key opens',
        responses: {
          '200': ok('The account: name, email, language (write in it), and the key name'),
          '401': error,
        },
      },
    },
    '/stages': {
      get: {
        operationId: 'listStages',
        summary: 'The stages of the pipeline in order',
        description:
          'Each stage has a stable `key` (saved, applied, screening, technical, test_task, final, offer, rejected, archived) used everywhere else, and a `name` the person may rename.',
        responses: { '200': ok('Stages: key, name, kind, position'), '401': error },
      },
    },
    '/vacancies': {
      get: {
        operationId: 'listVacancies',
        summary: 'Find vacancies',
        parameters: [
          {
            name: 'q',
            in: 'query',
            description: 'A word from the title, the company or the stack',
            schema: { type: 'string', maxLength: 100 },
          },
          {
            name: 'stage',
            in: 'query',
            description: 'A stage key',
            schema: { type: 'string' },
          },
          {
            name: 'url',
            in: 'query',
            description: 'The job page link: is it saved already?',
            schema: { type: 'string', format: 'uri' },
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 },
          },
        ],
        responses: {
          '200': ok('Vacancy summaries with `stage` {key, name} and `appUrl`; `meta.total`'),
          ...errors,
        },
      },
      post: {
        operationId: 'createVacancy',
        summary: 'Add a vacancy with the fields you read from its page',
        description:
          'Only `vacancy.title` and `vacancy.companyName` are required. `stage` is a stage key (the first stage when left out). For an application made earlier, give `savedAt` and `stageHistory` (oldest first, real dates, `YYYY-MM-DD`); the last entry is where it stands now. `nextStep` is a real task (never "Apply": that is the stage). 409 when the link is saved already.',
        requestBody: jsonBody(vacancyImportSchema),
        responses: { '201': ok('The vacancy with its timeline, notes and contacts'), ...errors },
      },
    },
    '/vacancies/from-url': {
      post: {
        operationId: 'createVacancyFromUrl',
        summary: 'Add a vacancy by its link: Jobtrove reads the page itself',
        description:
          'Saves what the page states (title, company, salary, location, stack, requirements, description). When the page cannot be opened (502) or does not state the title or company (400), read the page yourself and use POST /vacancies. 409 when the link is saved already.',
        requestBody: jsonBody(agentFromUrlSchema),
        responses: {
          '201': ok('The vacancy with its timeline, notes and contacts'),
          '502': error,
          ...errors,
        },
      },
    },
    '/link-preview': {
      post: {
        operationId: 'previewLink',
        summary: 'What a job page states about itself; nothing is saved',
        requestBody: jsonBody(agentLinkSchema),
        responses: {
          '200': ok('Fields read from the page; null where it says nothing'),
          '502': error,
          ...errors,
        },
      },
    },
    '/vacancies/{vacancyId}': {
      parameters: [idParameter],
      get: {
        operationId: 'getVacancy',
        summary: 'One vacancy with its timeline, notes, contacts and files',
        responses: { '200': ok('The vacancy'), ...errors },
      },
      patch: {
        operationId: 'updateVacancy',
        summary: 'Change some fields of a vacancy',
        description:
          'Send only the fields to change. The stage changes through POST /vacancies/{vacancyId}/stage.',
        requestBody: jsonBody(updateVacancySchema),
        responses: { '200': ok('The vacancy'), ...errors },
      },
    },
    '/vacancies/{vacancyId}/stage': {
      parameters: [idParameter],
      post: {
        operationId: 'moveVacancy',
        summary: 'Move a vacancy to another stage',
        description:
          '`stage` is a stage key; `date` is when it really happened (now when left out, never in the future).',
        requestBody: jsonBody(agentMoveSchema),
        responses: { '200': ok('The vacancy'), ...errors },
      },
    },
    '/vacancies/{vacancyId}/notes': {
      parameters: [idParameter],
      post: {
        operationId: 'addNote',
        summary: 'Add a note to a vacancy',
        requestBody: jsonBody(agentNoteSchema),
        responses: { '201': ok('The note'), ...errors },
      },
    },
  },
});
