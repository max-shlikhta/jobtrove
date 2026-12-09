'use client';

import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api, UNAUTHORIZED_EVENT } from './api';
import { useLocaleOptions, writeLocaleCookie } from './locale';
import type { Stage, User } from './types';

type SessionValue = {
  user: User;
  stages: Stage[];
  setUser: (user: User) => void;
  reloadStages: () => void;
  // Puts the app in another language and keeps the choice in the profile.
  changeLocale: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export const useSession = () => {
  const value = useContext(SessionContext);

  if (!value) {
    throw new Error('useSession outside <SessionProvider>');
  }

  return value;
};

// The signed-in person and their stages, loaded once for every page of the app. Without a
// session the browser goes to the sign-in page and comes back here afterwards.
export const SessionProvider = ({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback: ReactNode;
}) => {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [stagesVersion, setStagesVersion] = useState(0);
  const locale = useLocale();
  const options = useLocaleOptions();

  useEffect(() => {
    const toLogin = () => {
      const back = `${window.location.pathname}${window.location.search}`;
      router.replace(back === '/' ? '/login' : `/login?next=${encodeURIComponent(back)}`);
    };

    api<User>('/auth/me').then(setUser, toLogin);
    window.addEventListener(UNAUTHORIZED_EVENT, toLogin);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, toLogin);
    };
  }, [router]);

  useEffect(() => {
    if (user) {
      api<Stage[]>('/stages').then(setStages, () => undefined);
    }
  }, [user, stagesVersion]);

  const reloadStages = useCallback(() => {
    setStagesVersion((value) => value + 1);
  }, []);

  // The profile's language wins over this browser's: another device may have changed it. Until
  // one is chosen, the one this browser got (from its own languages) becomes the profile's.
  const savedLocale = user?.locale;
  const signedIn = user !== null;
  useEffect(() => {
    if (!signedIn) {
      return;
    }

    if (savedLocale && savedLocale !== locale && options.some((o) => o.code === savedLocale)) {
      writeLocaleCookie(savedLocale);
      router.refresh();
    } else if (!savedLocale) {
      api<User>('/auth/me', { method: 'PATCH', body: { locale } }).then(setUser, () => undefined);
    }
  }, [signedIn, savedLocale, locale, options, router]);

  const changeLocale = useCallback(
    async (code: string) => {
      writeLocaleCookie(code);
      setUser(await api<User>('/auth/me', { method: 'PATCH', body: { locale: code } }));
      // Stage names come from the API in the profile's language.
      reloadStages();
      router.refresh();
    },
    [reloadStages, router],
  );

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' });
    router.replace('/login');
  }, [router]);

  const value = useMemo(
    () => (user ? { user, stages, setUser, reloadStages, changeLocale, signOut } : null),
    [user, stages, reloadStages, changeLocale, signOut],
  );

  return value && stages.length > 0 ? (
    <SessionContext value={value}>{children}</SessionContext>
  ) : (
    fallback
  );
};
