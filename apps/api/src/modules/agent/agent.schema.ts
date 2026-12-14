import { z } from 'zod';
import { httpUrl, multilineText, pastDate, uuid } from '../../shared/schemas.js';

const stageKey = z.string().trim().min(1).max(40);

export const agentListSchema = z.object({
  // A word from the title, the company or the stack.
  q: z.string().trim().max(100).optional(),
  stage: stageKey.optional(),
  // The vacancy's own link: to learn whether it is saved already.
  url: httpUrl().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const agentFromUrlSchema = z.strictObject({
  url: httpUrl(),
  stage: stageKey.optional(),
  note: multilineText(20_000).optional(),
});

export const agentLinkSchema = z.strictObject({ url: httpUrl() });

// date: when the move really happened (YYYY-MM-DD or an ISO time); now when left out.
export const agentMoveSchema = z.strictObject({ stage: stageKey, date: pastDate.optional() });

export const agentNoteSchema = z.strictObject({ body: multilineText(20_000) });

// The code a deleting tool gives on its first call, sent back once the person has said yes.
export const confirmationField = z
  .string()
  .trim()
  .max(200)
  .optional()
  .describe(
    'Leave out on the first call: nothing is deleted, and the answer gives this code. Send it only after the person has explicitly confirmed this deletion in their own words.',
  );

const orderIds = z
  .array(uuid)
  .min(1)
  .max(500)
  .describe('The vacancy ids of the column, from the top');

export const agentOrderIdsSchema = z.strictObject({ ids: orderIds });

export const agentOrderSchema = z.strictObject({ stage: stageKey, ids: orderIds });

const stageNameField = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .nullable()
  .describe('The new name; null brings back the default name');

export const agentRenameSchema = z.strictObject({ name: stageNameField });

export const agentRenameStageSchema = z.strictObject({ stage: stageKey, name: stageNameField });

export const agentSearchSchema = z.strictObject({ q: z.string().trim().min(1).max(100) });

export const agentCalendarSchema = z
  .strictObject({
    from: z.iso.datetime({ offset: true }).describe('ISO time, e.g. 2026-12-01T00:00:00+02:00'),
    to: z.iso.datetime({ offset: true }),
  })
  .refine(
    ({ from, to }) =>
      Date.parse(to) > Date.parse(from) && Date.parse(to) - Date.parse(from) <= 120 * 86_400_000,
    'Range must be positive and at most 120 days',
  );

export const agentFileSchema = z.strictObject({
  name: z.string().trim().min(1).max(255),
  contentType: z.string().trim().max(120).optional(),
  sentAt: pastDate.optional(),
  contentBase64: z
    .string()
    .max(12_000_000)
    .regex(/^[A-Za-z0-9+/=\s]+$/, 'Must be base64')
    .describe('The file itself, base64-encoded (at most 8 MB)'),
});

export const agentProfileSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(120).nullable().optional(),
    headline: z.string().trim().min(1).max(160).nullable().optional(),
    weeklyGoal: z
      .number()
      .int()
      .min(1)
      .max(200)
      .optional()
      .describe('Applications a week the person aims for'),
  })
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change');
