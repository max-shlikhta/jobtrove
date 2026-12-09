import { readdirSync, readFileSync } from 'node:fs';
import type { Messages } from './i18n.types.js';

// The app's languages are the files in /locales (one JSON per language, shared with the web app):
// the API uses them for what it writes itself (Telegram, the calendar feed, the Excel export, the
// default stage names). Adding a language means adding a file there.
const LOCALES_DIR = new URL('../../../../locales/', import.meta.url);

export const DEFAULT_LOCALE = 'uk';

const catalogs = new Map<string, Messages>(
  readdirSync(LOCALES_DIR)
    .filter((file) => file.endsWith('.json'))
    .map((file): [string, Messages] => [
      file.slice(0, -'.json'.length),
      JSON.parse(readFileSync(new URL(file, LOCALES_DIR), 'utf8')) as Messages,
    ]),
);

export const LOCALES = [...catalogs.keys()];

export const isLocale = (value: unknown): value is string =>
  typeof value === 'string' && catalogs.has(value);

export const localeOf = (value: string | null | undefined) =>
  isLocale(value) ? value : DEFAULT_LOCALE;

const lookup = (messages: Messages | undefined, key: string) => {
  let node: Messages | string | undefined = messages;

  for (const part of key.split('.')) {
    node = typeof node === 'object' ? node[part] : undefined;
  }

  return typeof node === 'string' ? node : undefined;
};

// A message by its dotted key, in the person's language or else the default one, with
// `{name}` placeholders filled in.
export const translate = (
  locale: string | null | undefined,
  key: string,
  values: Record<string, string | number> = {},
) => {
  const message =
    lookup(catalogs.get(localeOf(locale)), key) ?? lookup(catalogs.get(DEFAULT_LOCALE), key) ?? key;
  return message.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
};
