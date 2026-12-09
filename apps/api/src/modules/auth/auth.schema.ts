import { z } from 'zod';
import { isLocale } from '../../shared/i18n.js';
import { email, text } from '../../shared/schemas.js';

const password = z.string().min(10, 'At least 10 characters').max(200);

export const registerSchema = z.strictObject({
  email,
  password,
  name: text(120).optional(),
});

export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1).max(200),
});

export const twoFactorCodeSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Six digits'),
});

// Where to go after Google: a path inside the app only, never another site.
export const googleStartSchema = z.object({
  returnTo: z
    .string()
    .regex(/^\/(?!\/)[\w\-./?=&%]*$/)
    .max(300)
    .optional()
    .catch(undefined),
});

export const googleCallbackSchema = z.object({
  code: z.string().min(1).max(2000).optional(),
  state: z.string().min(1).max(200).optional(),
  error: z.string().max(200).optional(),
});

export const updateProfileSchema = z
  .strictObject({
    name: text(120).nullable().optional(),
    headline: text(160).nullable().optional(),
    weeklyGoal: z.number().int().min(1).max(200).optional(),
    locale: z.string().refine(isLocale, 'Unknown language').optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change');

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().max(200).optional(),
  newPassword: password,
});
