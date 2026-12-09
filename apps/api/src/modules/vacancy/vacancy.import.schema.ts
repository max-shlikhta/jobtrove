import { z } from 'zod';
import { email, httpUrl, multilineText, pastDate, text } from '../../shared/schemas.js';
import { createVacancySchema } from './vacancy.schema.js';

// A whole vacancy as an outside writer sends it: an inbox file (Claude, a script) or an AI agent
// through the agent API. Stages are named by key, so the writer needs no ids.
export const vacancyImportFields = {
  // The stage's key ("saved", "applied", …); the first stage when left out.
  stage: z.string().trim().max(40).optional(),
  // When it was saved, for a vacancy added after the fact; now when left out.
  savedAt: pastDate.optional(),
  // How it moved, oldest first, with real dates (an application sent weeks ago): the last entry
  // is where it stands now, so "stage" is then left out or names the same stage.
  stageHistory: z
    .array(z.strictObject({ stage: z.string().trim().min(1).max(40), date: pastDate }))
    .max(20)
    .optional(),
  vacancy: createVacancySchema,
  note: multilineText(20_000).optional(),
  contacts: z
    .array(
      z.strictObject({
        name: text(120),
        role: text(120).optional(),
        email: email.optional(),
        link: httpUrl(1024).optional(),
      }),
    )
    .max(10)
    .optional(),
};

type ImportShape = {
  stage?: string | undefined;
  savedAt?: Date | undefined;
  stageHistory?: { stage: string; date: Date }[] | undefined;
};

export const checkStageHistory = (value: ImportShape, context: z.RefinementCtx) => {
  const history = value.stageHistory ?? [];
  const last = history.at(-1);

  if (value.stage && last && value.stage !== last.stage) {
    context.addIssue({
      code: 'custom',
      path: ['stage'],
      message: 'Must be the last stage of stageHistory, or left out',
    });
  }

  history.forEach((entry, index) => {
    const before = index === 0 ? value.savedAt : history[index - 1]?.date;

    if (before && entry.date < before) {
      context.addIssue({
        code: 'custom',
        path: ['stageHistory', index, 'date'],
        message: 'Must not be before the previous date',
      });
    }
  });
};

export const vacancyImportSchema = z
  .strictObject(vacancyImportFields)
  .superRefine(checkStageHistory);

export type VacancyImport = z.output<typeof vacancyImportSchema>;
