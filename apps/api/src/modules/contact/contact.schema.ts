import { z } from 'zod';
import { email, httpUrl, text } from '../../shared/schemas.js';

const fields = {
  name: text(120),
  role: text(120).nullable(),
  email: email.nullable(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{5,40}$/)
    .nullable(),
  link: httpUrl(1024).nullable(),
};

export const createContactSchema = z.strictObject({
  ...fields,
  role: fields.role.optional(),
  email: fields.email.optional(),
  phone: fields.phone.optional(),
  link: fields.link.optional(),
});

export const updateContactSchema = z
  .strictObject(fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change');

export type CreateContactInput = z.output<typeof createContactSchema>;
export type UpdateContactInput = z.output<typeof updateContactSchema>;
