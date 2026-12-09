import { z } from 'zod';
import { email } from '../../shared/schemas.js';
import { checkStageHistory, vacancyImportFields } from '../vacancy/vacancy.import.schema.js';

// One vacancy per file, as Claude or a script writes it (see inbox/README.md).
export const inboxFileSchema = z
  .strictObject({
    version: z.literal(1),
    // Whose account: needed only once there is more than one.
    user: email.optional(),
    ...vacancyImportFields,
  })
  .superRefine(checkStageHistory);

export type InboxFile = z.output<typeof inboxFileSchema>;
