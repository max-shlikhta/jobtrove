'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '../icon';
import { LanguageSwitch } from '../language-switch';
import { Avatar, Button, cx, PageHead, Search } from '../ui';
import { useSession } from '@/lib/session';
import { FULL_TRANSITION, SLIM_TRANSITION } from '@/lib/slim-bars';
import { Burger } from './burger';
import { Notifications, ThemeToggle } from './header-tools';
import type { AppHeaderProps } from './shell.types';
import { useShell } from './shell-context';

// The top of every page: the title, search (Cmd+K), the theme, the bell and "add by link". On a
// phone: the logo, the title, the search button, the avatar and the menu button.
export const AppHeader = ({ eyebrow, title, search, actions, plain = false }: AppHeaderProps) => {
  const { openAdd, slim, openPalette, menuOpen, toggleMenu } = useShell();
  const { changeLocale } = useSession();
  const t = useTranslations('nav');
  const [query, setQuery] = useState('');
  // On a phone, search starts in the menu; a page that filters by it (the board, the table) then
  // shows the field under its header, so what was searched for can be read, changed or cleared.
  const [phoneField, setPhoneField] = useState(Boolean(search?.value));

  if (search?.value && !phoneField) {
    setPhoneField(true);
  }

  const value = search ? search.value : query;
  const onChange = search ? search.onChange : setQuery;
  // Where the page does not filter by it, Enter opens the quick search with what was typed: it finds
  // vacancies, notes, contacts and the help at once.
  const submit = (text: string) => {
    if (!search && text.trim()) {
      setQuery('');
      openPalette(text.trim());
    }
  };

  return (
    <>
      {/* Phone: fixed to the top; read on, it slides up and its logo and title shrink towards
          the side, as Chatalog's header does. */}
      <header
        style={{ transition: slim ? SLIM_TRANSITION : FULL_TRANSITION }}
        className={cx(
          'fixed inset-x-0 top-0 z-40 border-b bg-background/88 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150 lg:hidden',
          slim ? '-translate-y-4 border-divider' : 'border-transparent',
        )}
      >
        <div className="flex h-[76px] items-center gap-3 px-[18px]">
          <div
            style={{ transition: slim ? SLIM_TRANSITION : FULL_TRANSITION }}
            className={cx(
              'flex min-w-0 flex-1 origin-left items-center gap-3',
              slim && 'translate-y-2 scale-[0.8]',
            )}
          >
            {/* The logo's place: the logo itself is the shell's and stays from tab to tab
                (phone-logo.tsx). */}
            <span aria-hidden="true" className="size-[38px] shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col">
              {eyebrow && (
                <span
                  style={{ transition: slim ? SLIM_TRANSITION : FULL_TRANSITION }}
                  className={cx(
                    'truncate text-[12.5px] font-bold text-muted-foreground',
                    slim && 'opacity-0',
                  )}
                >
                  {eyebrow}
                </span>
              )}
              {/* Slim, the eyebrow fades and the title rises into its place, to the bar's middle. */}
              <h1
                style={{ transition: slim ? SLIM_TRANSITION : FULL_TRANSITION }}
                className={cx(
                  'truncate text-2xl leading-[1.15] font-extrabold tracking-[-0.03em]',
                  slim && Boolean(eyebrow) && '-translate-y-[9px]',
                )}
              >
                {title}
              </h1>
            </div>
          </div>
          <div
            style={{ transition: slim ? SLIM_TRANSITION : FULL_TRANSITION }}
            className={cx('flex shrink-0 items-center gap-3', slim && 'translate-y-2 scale-90')}
          >
            <button
              type="button"
              aria-label={t('search')}
              onClick={() => {
                openPalette();
              }}
              className="btn-secondary flex size-11 shrink-0 items-center justify-center rounded-[14px] text-icon"
            >
              <Icon name="search" size={19} />
            </button>
            <Link href="/profile" aria-label={t('profile')} className="shrink-0">
              <Avatar size="header" />
            </Link>
            <Burger open={menuOpen} onClick={toggleMenu} />
          </div>
        </div>
      </header>
      <div
        aria-hidden="true"
        data-static
        className="-mt-5 h-[calc(76px+env(safe-area-inset-top))] shrink-0 lg:hidden"
      />
      {search && phoneField && (
        <Search value={value} onChange={onChange} onSubmit={submit} className="lg:hidden" />
      )}
      <div data-static className="hidden lg:block">
        <PageHead eyebrow={eyebrow} title={title}>
          <Search
            value={value}
            onChange={onChange}
            onSubmit={submit}
            onPalette={() => {
              openPalette(value.trim());
            }}
            className="flex-[0_1_300px]"
          />
          {actions}
          <LanguageSwitch onChange={(code) => void changeLocale(code)} />
          <ThemeToggle />
          <Notifications />
          {!plain && (
            <Button
              variant="primary"
              icon="link"
              onClick={() => {
                openAdd();
              }}
            >
              {t('addByLink')}
            </Button>
          )}
        </PageHead>
      </div>
    </>
  );
};
