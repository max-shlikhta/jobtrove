'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { WeeklyGoalBar } from '../board/board-extras';
import { Icon } from '../icon';
import { LanguagePicker } from '../language-switch';
import { ThemeToggle } from '../theme-toggle';
import { Avatar, cx, Search } from '../ui';
import { liveTokenCount } from '@/lib/api-tokens';
import { useSession } from '@/lib/session';
import type { HomeScreenWay } from '@/lib/home-screen.types';
import type { MenuRowProps, NavItem } from './shell.types';
import { ScrollingList } from './scrolling-list';
import { useShell } from './shell-context';
import { InstallApp, InstallSteps } from './install-app';
import { useCounts, useSection } from './sidebar';

const MenuRow = ({ item, active }: MenuRowProps) => (
  <Link
    href={item.href}
    aria-current={active ? 'page' : undefined}
    className={cx(
      'flex min-h-12 shrink-0 items-center gap-3.5 rounded-[14px] px-3.5 text-[15px] font-bold transition-colors duration-200',
      active ? 'bg-accent-soft text-accent-text' : 'hover:bg-chip',
    )}
  >
    <Icon name={item.icon} size={21} className={active ? 'text-accent-text' : 'text-icon'} />
    {item.label}
    {item.highlight && (
      <span className="ml-auto size-2.5 rounded-full bg-success shadow-[0_0_0_3px_var(--success-soft)]" />
    )}
    {item.count !== undefined && (
      <span
        className={cx(
          'ml-auto inline-flex h-[22px] min-w-[26px] items-center justify-center rounded-full px-2 text-xs font-extrabold',
          active ? 'bg-surface text-accent-text' : 'bg-chip text-muted-foreground',
        )}
      >
        {item.count}
      </span>
    )}
  </Link>
);

// As in Chatalog: the phone's menu slides in from the right under the header, with every section the
// computer's sidebar has, their counts, the week's goal, and the person with the theme and sign-out
// at its foot, always in sight. Search is at its top: Enter opens the quick search with what was
// typed. The page under it holds still; a tap beside it closes it.
export const PhoneMenu = () => {
  const { menuOpen, closeMenu, openPalette, agents } = useShell();
  const [query, setQuery] = useState('');
  const [installSteps, setInstallSteps] = useState<HomeScreenWay | null>(null);
  const { user, signOut, changeLocale } = useSession();
  const section = useSection();
  const counts = useCounts();
  const t = useTranslations('nav');

  const sections: (NavItem & { key: string })[] = [
    { key: 'overview', href: '/', label: t('overview'), icon: 'overview' },
    { key: 'board', href: '/board', label: t('board'), icon: 'board', count: counts.board },
    {
      key: 'all',
      href: '/vacancies',
      label: t('allVacancies'),
      icon: 'list',
      count: counts.all,
    },
    {
      key: 'calendar',
      href: '/calendar',
      label: t('calendar'),
      icon: 'calendar',
      count: counts.calendar,
    },
  ];
  const lists: (NavItem & { key: string })[] = [
    {
      key: 'rejected',
      href: '/vacancies?tab=rejected',
      label: t('rejected'),
      icon: 'rejected',
      count: counts.rejected,
    },
    {
      key: 'archived',
      href: '/vacancies?tab=archived',
      label: t('archive'),
      icon: 'archive',
      count: counts.archived,
    },
    {
      key: 'integrations',
      href: '/integrations',
      label: t('ai'),
      icon: 'sparkle',
      highlight: liveTokenCount(agents) > 0,
    },
    { key: 'help', href: '/help', label: t('help'), icon: 'help' },
  ];

  return (
    <>
      <div
        data-lock-scroll={menuOpen || undefined}
        className={cx(
          'fixed inset-x-0 top-[calc(76px+env(safe-area-inset-top))] bottom-0 z-40 lg:hidden',
          !menuOpen && 'pointer-events-none',
        )}
      >
        <button
          type="button"
          aria-label={t('closeMenu')}
          tabIndex={menuOpen ? 0 : -1}
          onClick={closeMenu}
          className={cx(
            'absolute inset-0 bg-overlay transition-opacity duration-350',
            menuOpen ? 'opacity-100' : 'opacity-0',
          )}
        />
        <aside
          aria-label={t('menu')}
          aria-hidden={!menuOpen}
          inert={!menuOpen}
          className={cx(
            'absolute inset-y-0 right-0 flex w-[84%] max-w-[360px] flex-col overflow-hidden rounded-l-[26px] bg-surface shadow-card transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]',
            menuOpen ? 'translate-x-0' : 'translate-x-[102%]',
          )}
        >
          <nav aria-label={t('sections')} className="flex min-h-0 flex-1 flex-col">
            <ScrollingList
              tone="surface"
              className="gap-1 px-3 pt-4 pb-3"
              centreOn={menuOpen ? section : undefined}
            >
              <Search
                value={query}
                onChange={setQuery}
                onSubmit={(text) => {
                  if (text.trim()) {
                    openPalette(text.trim());
                    setQuery('');
                    closeMenu();
                  }
                }}
                className="mb-2 shrink-0"
              />
              {sections.map((item) => (
                <MenuRow key={item.key} item={item} active={section === item.key} />
              ))}
              <span className="px-3.5 pt-3 pb-1 text-[11px] font-extrabold tracking-[0.1em] text-muted-foreground uppercase">
                {t('lists')}
              </span>
              {lists.map((item) => (
                <MenuRow key={item.key} item={item} active={section === item.key} />
              ))}
              <div className="pt-3">
                <WeeklyGoalBar />
              </div>
              <LanguagePicker
                onChange={(code) => void changeLocale(code)}
                className="mt-2 self-start"
              />
              <div className="pt-2">
                <InstallApp
                  onSteps={(way) => {
                    closeMenu();
                    setInstallSteps(way);
                  }}
                />
              </div>
            </ScrollingList>
          </nav>
          <div className="flex shrink-0 items-center gap-1 border-t border-divider px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <Link
              href="/profile"
              aria-current={section === 'profile' ? 'page' : undefined}
              className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-[14px] px-1.5 hover:bg-chip"
            >
              <Avatar size="sm" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-bold">{user.name ?? user.email}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.headline ?? user.email}
                </span>
              </span>
            </Link>
            <ThemeToggle />
            <button
              type="button"
              aria-label={t('signOut')}
              title={t('signOut')}
              onClick={() => {
                void signOut();
              }}
              className="flex size-11 shrink-0 items-center justify-center rounded-[14px] text-icon hover:bg-chip hover:text-foreground"
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </aside>
      </div>
      <InstallSteps
        way={installSteps}
        onClose={() => {
          setInstallSteps(null);
        }}
      />
    </>
  );
};
