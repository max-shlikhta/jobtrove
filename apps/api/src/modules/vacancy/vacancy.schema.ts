import { z } from 'zod';
import {
  httpUrl,
  isoDate,
  multilineText,
  pastDate,
  tags,
  text,
  uuid,
} from '../../shared/schemas.js';
import { SALARY_PERIODS, WORK_FORMATS } from './vacancy.model.js';

const salary = z.number().int().min(0).max(100_000_000);

const fields = {
  title: text(200),
  companyName: text(160),
  // The company's own site: its logo is taken from there.
  companyWebsite: httpUrl().nullable(),
  url: httpUrl().nullable(),
  source: text(40).nullable(),
  location: text(160).nullable(),
  workFormat: z.enum(WORK_FORMATS).nullable(),
  employment: text(40).nullable(),
  seniority: text(40).nullable(),
  salaryMin: salary.nullable(),
  salaryMax: salary.nullable(),
  salaryCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .nullable(),
  salaryPeriod: z.enum(SALARY_PERIODS).nullable(),
  description: multilineText(20_000).nullable(),
  requirements: tags(40, 300),
  benefits: tags(40, 300),
  stack: tags(40, 40),
  prep: z.array(z.strictObject({ text: text(200), done: z.boolean() })).max(60),
  nextStep: text(200).nullable(),
  nextStepAt: isoDate.nullable(),
  priority: z.number().int().min(0).max(3),
};

const salaryOrder = (value: { salaryMin?: number | null; salaryMax?: number | null }) =>
  value.salaryMin == null || value.salaryMax == null || value.salaryMin <= value.salaryMax;

const salaryIssue = { message: 'Must not be above salaryMax', path: ['salaryMin'] };

export const createVacancySchema = z
  .strictObject({
    ...fields,
    url: fields.url.optional(),
    companyWebsite: fields.companyWebsite.optional(),
    source: fields.source.optional(),
    location: fields.location.optional(),
    workFormat: fields.workFormat.optional(),
    employment: fields.employment.optional(),
    seniority: fields.seniority.optional(),
    salaryMin: fields.salaryMin.optional(),
    salaryMax: fields.salaryMax.optional(),
    salaryCurrency: fields.salaryCurrency.optional(),
    salaryPeriod: fields.salaryPeriod.optional(),
    description: fields.description.optional(),
    requirements: fields.requirements.optional(),
    benefits: fields.benefits.optional(),
    stack: fields.stack.optional(),
    prep: fields.prep.optional(),
    nextStep: fields.nextStep.optional(),
    nextStepAt: fields.nextStepAt.optional(),
    priority: fields.priority.optional(),
    stageId: uuid.optional(),
  })
  .refine(salaryOrder, salaryIssue);

export const updateVacancySchema = z
  .strictObject(fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change')
  .refine(salaryOrder, salaryIssue);

// occurredAt: when the move really happened (an old application added later); now when left out.
export const moveVacancySchema = z.strictObject({ stageId: uuid, occurredAt: pastDate.optional() });

// A board column in the order the person put it: the ids of its cards from the top.
export const orderVacanciesSchema = z.strictObject({
  stageId: uuid,
  ids: z.array(uuid).min(1).max(500),
});

export const listVacanciesSchema = z.object({
  stageId: uuid.optional(),
  q: z.string().trim().max(100).optional(),
});

// Picked rows of the table (comma-separated ids), or every vacancy when left out.
export const exportVacanciesSchema = z.object({
  ids: z
    .string()
    .max(20_000)
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(uuid).max(500))
    .optional(),
});

export const linkPreviewSchema = z.strictObject({ url: httpUrl() });

export type CreateVacancyInput = z.output<typeof createVacancySchema>;
export type UpdateVacancyInput = z.output<typeof updateVacancySchema>;
