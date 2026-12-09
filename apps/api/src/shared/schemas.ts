import { z } from 'zod';
import { isNotFuture } from './time.js';

const FORBIDDEN_CHARACTERS = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u;
const VISIBLE_CHARACTER = /[\p{L}\p{N}\p{P}\p{S}]/u;

const normalizeUnicode = (value: string) => value.normalize('NFC');

export const text = (max: number) =>
  z
    .string()
    .overwrite(normalizeUnicode)
    .trim()
    .min(1)
    .max(max)
    .refine((value) => !FORBIDDEN_CHARACTERS.test(value), 'Must not contain control characters')
    .refine((value) => VISIBLE_CHARACTER.test(value), 'Must contain visible characters');

export const multilineText = (max: number) =>
  z
    .string()
    .transform((value) => normalizeUnicode(value).replace(/\r\n?/g, '\n').trim())
    .pipe(
      z
        .string()
        .min(1)
        .max(max)
        .refine(
          (value) => !FORBIDDEN_CHARACTERS.test(value.replace(/[\n\t]/g, ' ')),
          'Must not contain control characters',
        )
        .refine((value) => VISIBLE_CHARACTER.test(value), 'Must contain visible characters'),
    );

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const httpUrl = (max = 2048) => z.url({ protocol: /^https?$/ }).max(max);

export const uuid = z.uuid().transform((value) => value.toLowerCase());

export const isoDate = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

// When something already happened: a full ISO time, or a bare day (YYYY-MM-DD, taken as noon in
// Kyiv so it stays on that day), never later than today.
export const pastDate = z
  .union([z.iso.datetime({ offset: true }), z.iso.date()])
  .transform((value) => new Date(value.length === 10 ? `${value}T12:00:00+02:00` : value))
  .refine((value) => isNotFuture(value), 'Must not be in the future');

export const tags = (count: number, length: number) => z.array(text(length)).max(count);

export const nonEmptyPatch = (value: Record<string, unknown>) => Object.keys(value).length > 0;
