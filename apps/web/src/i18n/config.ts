// Shared by the server and the browser: where the choice of language is kept and what the app
// falls back to. The languages themselves are the files in /locales.
export const DEFAULT_LOCALE = 'uk';
export const LOCALE_COOKIE = 'jobtrove_locale';
// A year: the choice outlives a session, and the profile keeps it for other browsers.
export const LOCALE_COOKIE_MAX_AGE = 365 * 24 * 60 * 60;

// The best of the available languages for an Accept-Language header ("en-GB,en;q=0.9,uk;q=0.8").
export const negotiateLocale = (header: string | null, available: string[]) => {
  const wanted = (header ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...params] = part.trim().split(';');
      const quality = params.find((param) => param.trim().startsWith('q='));
      return { tag: tag.toLowerCase(), q: quality ? Number(quality.trim().slice(2)) : 1 };
    })
    .filter((entry) => entry.tag && entry.q > 0)
    .sort((a, b) => b.q - a.q);

  for (const { tag } of wanted) {
    const base = tag.split('-')[0] ?? '';
    // Russian speakers in Ukraine read Ukrainian rather than English.
    const found = [tag, base, ...(base === 'ru' ? ['uk'] : [])].find((code) =>
      available.includes(code),
    );

    if (found) {
      return found;
    }
  }

  return DEFAULT_LOCALE;
};
