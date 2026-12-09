'use client';

import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useHelp } from '@/lib/help';
import { readRecent, VACANCY_CHANGED } from '@/lib/recent';
import { excerpt, matchScore, searchTerms, vacancyText } from '@/lib/search';
import type { SearchHit, SearchHitKind } from '@/lib/search.types';
import { useSession } from '@/lib/session';
import { isProgressStage } from '@/lib/stages';
import { applyTheme, readTheme } from '@/lib/theme';
import type { VacancySummary } from '@/lib/types';
import { Icon } from '../icon';
import { ClearButton, cx, Marked } from '../ui';
import type { IconName } from '../ui/ui.types';
import type { CommandPaletteProps, PaletteGroup, PaletteItem, ScoredItem } from './shell.types';

// Each page's name and the extra words it is found by are in /locales (palette.pages).
const PAGES = [
  { key: 'overview', href: '/', icon: 'overview' },
  { key: 'board', href: '/board', icon: 'board' },
  { key: 'vacancies', href: '/vacancies', icon: 'list' },
  { key: 'calendar', href: '/calendar', icon: 'calendar' },
  { key: 'rejected', href: '/vacancies?tab=rejected', icon: 'rejected' },
  { key: 'archived', href: '/vacancies?tab=archived', icon: 'archive' },
  { key: 'integrations', href: '/integrations', icon: 'sparkle' },
  { key: 'profile', href: '/profile', icon: 'user' },
  { key: 'help', href: '/help', icon: 'help' },
] as const;

// With a query the groups go from what is most likely wanted to the least.
const GROUP_ORDER: PaletteGroup[] = [
  'current',
  'recent',
  'vacancies',
  'inside',
  'help',
  'pages',
  'actions',
];
const GROUP_LIMIT: Partial<Record<PaletteGroup, number>> = {
  vacancies: 12,
  inside: 10,
  help: 6,
  current: 8,
};

const HIT_ICONS: Record<SearchHitKind, IconName> = {
  note: 'note',
  contact: 'user',
  event: 'calendar',
  vacancy: 'file',
};

// Where on the vacancy page a hit stands: its area there, and the phone's tab that shows it.
const HIT_PLACES: Record<SearchHitKind, { area: string; tab: string }> = {
  note: { area: 'notes', tab: 'details' },
  contact: { area: 'contacts', tab: 'people' },
  event: { area: 'timeline', tab: 'timeline' },
  vacancy: { area: 'about', tab: 'details' },
};

const findLink = (path: string, query: string, extra: Record<string, string> = {}) =>
  `${path}?${new URLSearchParams({ ...extra, find: query }).toString()}`;

// Cmd+K: a field over the page that finds vacancies, what is written inside them (notes,
// contacts, events, descriptions), the help, pages and actions as you type. A result opens where
// it stands, the words marked, as a phone's settings search does.
export const CommandPalette = ({ open, initialQuery, onClose, onAdd }: CommandPaletteProps) => {
  const router = useRouter();
  const pathname = usePathname();
  const { stages } = useSession();
  const t = useTranslations('palette');
  const format = useFormat();
  const help = useHelp();
  const ref = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [vacancies, setVacancies] = useState<VacancySummary[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [hits, setHits] = useState<{ query: string; hits: SearchHit[] }>({ query: '', hits: [] });
  const trimmed = query.trim();
  const terms = useMemo(() => searchTerms(trimmed), [trimmed]);
  const currentId = /^\/vacancies\/([0-9a-f-]{36})$/.exec(pathname)?.[1];

  useEffect(() => {
    const dialog = ref.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      setQuery(initialQuery);
      setActive(0);
      setRecent(readRecent());
      dialog.showModal();
      api<VacancySummary[]>('/vacancies').then(setVacancies, () => {
        // The pages, the help and the actions still work without the list.
        setVacancies([]);
      });
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialQuery]);

  // What is written inside vacancies is searched on the server, a moment after typing stops.
  useEffect(() => {
    if (!open || trimmed.length < 2) {
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      api<SearchHit[]>(`/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      }).then(
        (found) => {
          setHits({ query: trimmed, hits: found });
        },
        () => {
          // Without the server the rest of the results still stand.
          setHits({ query: trimmed, hits: [] });
        },
      );
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, trimmed]);

  const items = useMemo<PaletteItem[]>(() => {
    const go = (href: string) => () => {
      router.push(href);
    };
    const dark = readTheme() === 'dark';
    const stageName = new Map(stages.map((stage) => [stage.id, stage.name]));
    const current = vacancies.find((vacancy) => vacancy.id === currentId);
    const textOf = (vacancy: VacancySummary) =>
      vacancyText(
        vacancy,
        vacancy.workFormat && format.workFormat(vacancy.workFormat),
        stageName.get(vacancy.stageId),
      );
    const listed = new Set(
      vacancies
        .filter((vacancy) => matchScore(textOf(vacancy), terms) !== null)
        .map((vacancy) => vacancy.id),
    );

    const move = (vacancy: VacancySummary, stageId: string) => async () => {
      await api(`/vacancies/${vacancy.id}/stage`, { method: 'POST', body: { stageId } });
      window.dispatchEvent(new CustomEvent(VACANCY_CHANGED, { detail: vacancy.id }));
    };

    const vacancyItem = (
      vacancy: VacancySummary,
      group: PaletteGroup,
      extra: Partial<PaletteItem> = {},
    ): PaletteItem => ({
      id: `${group}-${vacancy.id}`,
      group,
      label: vacancy.company ? `${vacancy.title} · ${vacancy.company.name}` : vacancy.title,
      hint: stageName.get(vacancy.stageId),
      icon: 'briefcase',
      words: textOf(vacancy),
      run: go(trimmed ? findLink(`/vacancies/${vacancy.id}`, trimmed) : `/vacancies/${vacancy.id}`),
      ...extra,
    });

    return [
      ...(current
        ? stages
            .filter((stage) => stage.id !== current.stageId)
            .map((stage): PaletteItem => ({
              id: `move-${stage.id}`,
              group: 'current',
              label: isProgressStage(stage)
                ? t('moveTo', { stage: stage.name })
                : t('closeAs', { stage: stage.name }),
              icon: isProgressStage(stage) ? 'arrowRight' : 'archive',
              words: t('moveWords'),
              onlyFound: !isProgressStage(stage),
              run: () => {
                move(current, stage.id)().catch(() => {
                  window.alert(t('moveFailed'));
                });
              },
            }))
        : []),
      ...(current?.url
        ? [
            {
              id: 'open-url',
              group: 'current' as const,
              label: t('openPosting'),
              icon: 'link' as const,
              words: t('openPostingWords'),
              run: () => {
                window.open(current.url ?? '', '_blank', 'noopener');
              },
            },
          ]
        : []),
      ...recent
        .map((id) => vacancies.find((vacancy) => vacancy.id === id))
        .filter(
          (vacancy): vacancy is VacancySummary => vacancy !== undefined && vacancy.id !== currentId,
        )
        .map((vacancy) =>
          vacancyItem(vacancy, 'recent', { icon: 'clock', run: go(`/vacancies/${vacancy.id}`) }),
        ),
      ...vacancies.map((vacancy) => ({ ...vacancyItem(vacancy, 'vacancies'), onlyFound: true })),
      // After the vacancies found, the way to see them all in the table.
      ...(trimmed && listed.size > 0
        ? [
            {
              id: 'table',
              group: 'vacancies' as const,
              label: t('inTable', { query: trimmed }),
              icon: 'list' as const,
              found: true,
              run: go(`/vacancies?tab=all&q=${encodeURIComponent(trimmed)}`),
            },
          ]
        : []),
      ...(hits.query === trimmed ? hits.hits : [])
        .filter((hit) => !(hit.kind === 'vacancy' && listed.has(hit.vacancyId)))
        .map((hit): PaletteItem => ({
          id: `hit-${hit.kind}-${hit.id}`,
          group: 'inside',
          label:
            hit.kind === 'vacancy'
              ? `${hit.vacancyTitle}${hit.companyName ? ` · ${hit.companyName}` : ''}`
              : `${hit.kind === 'note' ? t('hits.note') : hit.title} · ${hit.vacancyTitle}`,
          detail: hit.snippet || undefined,
          hint: hit.at ? format.shortDay(hit.at) : t(`hits.${hit.kind}`),
          icon: HIT_ICONS[hit.kind],
          found: true,
          run: go(
            findLink(`/vacancies/${hit.vacancyId}`, trimmed, {
              at: HIT_PLACES[hit.kind].area,
              tab: HIT_PLACES[hit.kind].tab,
            }),
          ),
        })),
      ...help.entries.map((entry): PaletteItem => ({
        id: `help-${entry.id}`,
        group: 'help',
        label: entry.area === 'questions' ? entry.title : t('helpTopic', { title: entry.title }),
        detail: entry.text,
        icon: 'help',
        onlyFound: true,
        run: go(findLink('/help', trimmed, { at: entry.area })),
      })),
      {
        id: 'add',
        group: 'actions',
        label: t('add'),
        icon: 'link',
        words: t('addWords'),
        run: () => {
          onAdd();
        },
      },
      {
        id: 'theme',
        group: 'actions',
        label: dark ? t('lightTheme') : t('darkTheme'),
        icon: dark ? 'sun' : 'moon',
        words: t('themeWords'),
        run: () => {
          applyTheme(dark ? 'light' : 'dark');
        },
      },
      {
        id: 'export',
        group: 'actions',
        label: t('export'),
        icon: 'download',
        words: t('exportWords'),
        run: () => {
          window.location.assign('/api/v1/vacancies/export.xlsx');
        },
      },
      ...PAGES.map((page) => ({
        id: `page-${page.href}`,
        group: 'pages' as const,
        label: t(`pages.${page.key}.label`),
        icon: page.icon,
        words: t(`pages.${page.key}.words`),
        run: go(page.href),
      })),
    ];
  }, [router, onAdd, stages, vacancies, recent, hits, trimmed, terms, currentId, t, format, help]);

  const found = useMemo<ScoredItem[]>(() => {
    if (terms.length === 0) {
      // Nothing typed: what is at hand, without every vacancy and the whole help. Before any
      // vacancy was opened, the first few of the list stand in for the recent ones.
      const hasRecent = items.some((item) => item.group === 'recent');
      return items
        .filter(
          (item, index) =>
            (!item.onlyFound && !item.found) ||
            (!hasRecent &&
              item.group === 'vacancies' &&
              item.onlyFound &&
              items.findIndex((first) => first.group === 'vacancies') + 5 > index),
        )
        .map((item) => ({ ...item, score: 0 }));
    }

    const scored = items.flatMap((item): ScoredItem[] => {
      if (item.found) {
        return [{ ...item, score: 1 }];
      }

      // The help is found by its words; the title of a topic counts more than its text.
      const score =
        item.group === 'help'
          ? Math.max(
              (matchScore(item.label, terms) ?? -1) * 2,
              matchScore(`${item.label} ${item.detail ?? ''}`, terms) ?? -1,
            )
          : (matchScore(`${item.label} ${item.hint ?? ''} ${item.words ?? ''}`, terms) ?? -1);
      return score >= 0 && item.group !== 'recent' ? [{ ...item, score }] : [];
    });

    // One help result per topic, as a phone's settings show one row per setting.
    const seenAreas = new Set<string>();

    return GROUP_ORDER.flatMap((group) =>
      scored
        .filter((item) => item.group === group)
        .sort((a, b) => b.score - a.score)
        .filter((item) => {
          if (group !== 'help') {
            return true;
          }

          const area = item.label;

          if (seenAreas.has(area)) {
            return false;
          }

          seenAreas.add(area);
          return true;
        })
        .slice(0, GROUP_LIMIT[group] ?? 20),
    );
  }, [items, terms]);

  const close = () => {
    setQuery('');
    setActive(0);
    onClose();
  };

  const pick = (item: PaletteItem | undefined) => {
    if (item) {
      close();
      item.run();
    }
  };

  const current = Math.min(active, Math.max(found.length - 1, 0));

  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${String(current)}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  return (
    <dialog
      ref={ref}
      aria-label={t('title')}
      data-no-found
      onClose={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
      className="modal m-0 mx-auto mt-[max(12px,env(safe-area-inset-top))] max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-xl overflow-hidden rounded-[22px] border border-border bg-surface p-0 text-foreground shadow-pop backdrop:bg-overlay backdrop:backdrop-blur-[2px] open:flex open:animate-appear open:flex-col sm:mt-[12vh] sm:max-h-[70dvh]"
    >
      <label className="flex items-center gap-3 border-b border-divider px-4">
        <Icon name="search" size={18} className="text-muted-foreground" />
        <input
          ref={inputRef}
          autoFocus
          type="text"
          enterKeyHint="go"
          value={query}
          placeholder={t('placeholder')}
          aria-label={t('inputLabel')}
          aria-controls="palette-list"
          aria-activedescendant={found[current] ? `palette-${found[current].id}` : undefined}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActive((current + 1) % Math.max(found.length, 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActive((current - 1 + found.length) % Math.max(found.length, 1));
            } else if (event.key === 'Enter') {
              event.preventDefault();
              pick(found[current]);
            }
          }}
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        {query && (
          <ClearButton
            onClear={() => {
              setQuery('');
              setActive(0);
              inputRef.current?.focus();
            }}
          />
        )}
        <kbd className="hidden h-[26px] items-center rounded-[7px] border border-border-input bg-chip px-2 font-sans text-xs font-bold text-muted-foreground sm:inline-flex">
          Esc
        </kbd>
        <button
          type="button"
          onClick={close}
          className="-mr-1 h-11 px-1 text-[14px] font-bold text-accent-text sm:hidden"
        >
          {t('cancel')}
        </button>
      </label>
      <ul id="palette-list" ref={listRef} role="listbox" className="flex-1 overflow-y-auto p-2">
        {found.length === 0 && (
          <li className="px-3 py-6 text-center text-[13.5px] text-muted-foreground">
            {t('nothing')}
          </li>
        )}
        {found.map((item, index) => (
          <li key={item.id} role="presentation">
            {(index === 0 || found[index - 1]?.group !== item.group) && (
              <span className="block px-3 pt-2.5 pb-1 text-[11px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">
                {t(`groups.${item.group}`)}
              </span>
            )}
            <button
              id={`palette-${item.id}`}
              data-index={index}
              type="button"
              role="option"
              aria-selected={index === current}
              tabIndex={-1}
              onMouseMove={() => {
                setActive(index);
              }}
              onClick={() => {
                pick(item);
              }}
              className={cx(
                'flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left',
                index === current && 'bg-accent-soft',
              )}
            >
              <span
                className={cx(
                  'flex size-8 shrink-0 items-center justify-center rounded-[10px]',
                  index === current ? 'bg-surface text-accent-text' : 'bg-chip text-icon',
                )}
              >
                <Icon name={item.icon} size={16} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-bold">
                  <Marked text={item.label} terms={terms} />
                </span>
                {item.detail && terms.length > 0 && (
                  <span className="line-clamp-2 text-[12.5px] leading-snug text-muted-foreground">
                    <Marked text={excerpt(item.detail, terms)} terms={terms} />
                  </span>
                )}
              </span>
              {item.hint && (
                <span className="shrink-0 self-start pt-0.5 text-[12.5px] font-semibold text-muted-foreground">
                  {item.hint}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  );
};
