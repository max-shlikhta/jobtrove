import type { Messages } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { cookies, headers } from 'next/headers';
import { LOCALE_COOKIE, negotiateLocale } from './config';
import { LOCALE_CODES } from './locales';

// The language of a request: the one the person chose (a cookie the app keeps in step with their
// profile), else the best one their browser asks for.
export default getRequestConfig(async () => {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale =
    chosen && LOCALE_CODES.includes(chosen)
      ? chosen
      : negotiateLocale((await headers()).get('accept-language'), LOCALE_CODES);
  const messages = (
    (await import(`../../../../locales/${locale}.json`)) as {
      default: Messages;
    }
  ).default;

  return { locale, messages, timeZone: 'Europe/Kyiv' };
});
