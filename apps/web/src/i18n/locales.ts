import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_LOCALE } from './config';
import type { LocaleOption } from './i18n.types';

// The languages are the files in /locales at the repository's root; the web app runs from
// apps/web (dev, build and the Docker copy alike). Read once: a new language needs a rebuild.
const LOCALES_DIR = join(process.cwd(), '..', '..', 'locales');

const read = (): LocaleOption[] => {
  try {
    return readdirSync(LOCALES_DIR)
      .filter((file) => file.endsWith('.json'))
      .map((file) => {
        const code = file.slice(0, -'.json'.length);
        const messages = JSON.parse(readFileSync(join(LOCALES_DIR, file), 'utf8')) as {
          meta?: { name?: string };
        };
        return { code, name: messages.meta?.name ?? code };
      })
      .sort((a, b) => (a.code === DEFAULT_LOCALE ? -1 : b.code === DEFAULT_LOCALE ? 1 : 0));
  } catch (error) {
    console.error('[i18n] Cannot read the languages in /locales', error);
    return [{ code: DEFAULT_LOCALE, name: DEFAULT_LOCALE }];
  }
};

export const LOCALE_OPTIONS = read();
export const LOCALE_CODES = LOCALE_OPTIONS.map((option) => option.code);
