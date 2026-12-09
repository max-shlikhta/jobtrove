import type uk from '../../../../locales/uk.json';

// The Ukrainian file is the source: every other language has the same keys (checked by the API's
// locales test), so a key missing from it is a type error.
declare module 'next-intl' {
  // Only an interface merges into next-intl's own AppConfig.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface AppConfig {
    Locale: string;
    Messages: typeof uk;
  }
}

// A language the app can switch to: its code (the file name in /locales) and its own name.
export type LocaleOption = { code: string; name: string };
