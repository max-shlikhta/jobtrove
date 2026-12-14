import { z } from 'zod';
import { isoDate, multilineText, text } from '../../shared/schemas.js';
import { USER_EVENT_TYPES } from './timeline.model.js';

const fields = {
  type: z.enum(USER_EVENT_TYPES),
  title: text(200),
  details: multilineText(10_000).nullable(),
  occurredAt: isoDate,
  durationMinutes: z.number().int().min(1).max(1440).nullable(),
  participants: text(300).nullable(),
  rating: z.number().int().min(1).max(5).nullable(),
  feedback: multilineText(20_000).nullable(),
};

export const createEventSchema = z.strictObject({
  ...fields,
  details: fields.details.optional(),
  durationMinutes: fields.durationMinutes.optional(),
  participants: fields.participants.optional(),
  rating: fields.rating.optional(),
  feedback: fields.feedback.optional(),
});

export const updateEventSchema = z
  .strictObject(fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change');

export type CreateEventInput = z.output<typeof createEventSchema>;
export type UpdateEventInput = z.output<typeof updateEventSchema>;
