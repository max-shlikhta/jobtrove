import { z } from 'zod';
import { httpUrl, multilineText, pastDate } from '../../shared/schemas.js';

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
