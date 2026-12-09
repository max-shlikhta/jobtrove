'use client';

import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext } from 'react';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from '@/i18n/config';
import type { LocaleOption } from '@/i18n/i18n.types';

const LocalesContext = createContext<LocaleOption[]>([]);

// The languages there are (the files in /locales), read by the server for the switcher.
export const LocalesProvider = ({
  options,
  children,
}: {
  options: LocaleOption[];
  children: ReactNode;
}) => <LocalesContext value={options}>{children}</LocalesContext>;

export const useLocaleOptions = () => useContext(LocalesContext);

// The cookie the server reads the language from (i18n/request.ts).
export const writeLocaleCookie = (code: string) => {
  document.cookie = `${LOCALE_COOKIE}=${encodeURIComponent(code)}; path=/; max-age=${String(LOCALE_COOKIE_MAX_AGE)}; samesite=lax`;
};

// Switches the language of this browser: the server draws the page again in it. A signed-in
// person also keeps it in the profile (lib/session.tsx), for other browsers and what the app sends.
export const useSwitchLocale = () => {
  const router = useRouter();
  const current = useLocale();

  return useCallback(
    (code: string) => {
      if (code === current) {
        return;
      }

      writeLocaleCookie(code);
      router.refresh();
    },
    [current, router],
  );
};
