'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { VacancyForm } from '../vacancy-form';
import { CommandPalette } from './command-palette';
import { liveTokenCount } from '@/lib/api-tokens';
import type { ApiToken, Dashboard } from '@/lib/types';
import { useResource } from '@/lib/use-resource';
import { useSlimBars } from '@/lib/use-slim-bars';
import type { ShellValue } from './shell.types';

const ShellContext = createContext<ShellValue | null>(null);

// A link handed over by the browser button (?add=) or the phone's «Поділитися» (?url= / ?text=).
const handedLink = () => {
  if (typeof window === 'undefined') {
    return null;
  }

  const params = new URLSearchParams(window.location.search);
  const given = [params.get('add'), params.get('url'), params.get('text')].find(Boolean) ?? '';
  return /https?:\/\/[^\s]+/.exec(given)?.[0] ?? null;
};

export const useShell = () => {
  const value = useContext(ShellContext);

  if (!value) {
    throw new Error('useShell outside <ShellProvider>');
  }

  return value;
};

export const ShellProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { data: summary, reload } = useResource<Dashboard>('/dashboard');
  const { data: agents, reload: refreshAgents } = useResource<ApiToken[]>('/api-tokens');
  const [adding, setAdding] = useState<{ stageId?: string; url?: string } | null>(() => {
    const url = handedLink();
    return url ? { url } : null;
  });
  // Each opening gets a fresh form; closing keeps the same one, so it can fade out.
  const [addRound, setAddRound] = useState(0);
  const [palette, setPalette] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  // While the menu is open the header stays full, the menu hanging under it.
  const slim = useSlimBars(pathname) && !menuOpen;

  // Another page closes the menu.
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  const toggleMenu = useCallback(() => {
    setMenuOpen((open) => !open);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  // Counts follow what was done on the page just left.
  useEffect(() => {
    reload();
  }, [pathname, reload]);

  const openAdd = useCallback((stageId?: string) => {
    setAdding(stageId ? { stageId } : {});
    setAddRound((round) => round + 1);
  }, []);

  // The handed link is taken once; a reload must not open the form again.
  useEffect(() => {
    if (handedLink()) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const openPalette = useCallback((query = '') => {
    setPaletteQuery(query);
    setPalette(true);
  }, []);

  // Cmd+K (Ctrl+K elsewhere) from anywhere in the app; «/» goes to the page's own search field
  // where it has one in sight, otherwise to the quick search.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteQuery('');
        setPalette((current) => !current);
        return;
      }

      const target = event.target as HTMLElement | null;
      const typing =
        target?.closest(
          'input, textarea, select, [contenteditable=""], [contenteditable="true"]',
        ) ?? document.querySelector('dialog[open]');

      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !typing) {
        event.preventDefault();
        const field = [
          ...document.querySelectorAll<HTMLInputElement>('main input[type="search"]'),
        ].find((input) => input.getClientRects().length > 0);

        if (field) {
          field.focus();
          field.select();
        } else {
          setPaletteQuery('');
          setPalette(true);
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const value = useMemo(
    () => ({
      openAdd,
      summary,
      refresh: reload,
      agents,
      refreshAgents,
      slim,
      openPalette,
      menuOpen,
      toggleMenu,
      closeMenu,
    }),
    [
      openAdd,
      summary,
      reload,
      agents,
      refreshAgents,
      slim,
      openPalette,
      menuOpen,
      toggleMenu,
      closeMenu,
    ],
  );

  return (
    <ShellContext value={value}>
      {children}
      <CommandPalette
        open={palette}
        initialQuery={paletteQuery}
        onClose={() => {
          setPalette(false);
        }}
        onAdd={openAdd}
      />
      <VacancyForm
        key={`add-${String(addRound)}`}
        open={adding !== null}
        stageId={adding?.stageId}
        initialUrl={adding?.url}
        agentConnected={liveTokenCount(agents) > 0}
        onClose={() => {
          setAdding(null);
        }}
        onSaved={(vacancy) => {
          setAdding(null);
          reload();
          router.push(`/vacancies/${vacancy.id}`);
        }}
      />
    </ShellContext>
  );
};
