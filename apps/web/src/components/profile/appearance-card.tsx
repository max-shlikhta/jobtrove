'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSession } from '@/lib/session';
import { applyTheme, readTheme, type Theme } from '@/lib/theme';
import { Icon } from '../icon';
import { LanguagePicker } from '../language-switch';
import { Card, cx } from '../ui';
import type { ThemeOption } from './profile.types';

const OPTIONS: ThemeOption[] = [
  { id: 'auto', icon: 'sparkle' },
  { id: 'light', icon: 'sun' },
  { id: 'dark', icon: 'moon' },
];

// The language, then the theme as three tiles, each with a small picture of the page in it.
export const AppearanceCard = () => {
  // This page is drawn in the browser only (after the session loads), so localStorage is there.
  const [theme, setTheme] = useState<Theme>(readTheme);
  const t = useTranslations('appearance');
  const { changeLocale } = useSession();

  return (
    <Card title={t('title')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13.5px] font-bold">{t('language')}</span>
        <LanguagePicker
          onChange={(code) => {
            void changeLocale(code);
          }}
        />
      </div>
      <div role="radiogroup" aria-label={t('theme')} className="grid grid-cols-3 gap-2.5">
        {OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={theme === option.id}
            onClick={() => {
              applyTheme(option.id);
              setTheme(option.id);
            }}
            className={cx(
              'flex flex-col gap-2 rounded-2xl border p-2 text-left transition-colors',
              theme === option.id
                ? 'border-accent bg-accent-soft'
                : 'border-border hover:border-border-strong',
            )}
          >
            <span
              aria-hidden="true"
              className={cx(
                'flex h-14 overflow-hidden rounded-xl border border-border',
                option.id === 'light' && 'bg-paper-light',
                option.id === 'dark' && 'bg-paper-dark',
                option.id === 'auto' &&
                  'bg-linear-to-r from-paper-light from-50% to-paper-dark to-50%',
              )}
            >
              <span className="m-1.5 w-1/4 rounded-md bg-ink" />
              <span className="my-1.5 mr-1.5 flex flex-1 flex-col gap-1">
                <span className="h-2 w-3/4 rounded-sm bg-accent/60" />
                <span className="h-2 w-1/2 rounded-sm bg-ink-muted/50" />
              </span>
            </span>
            <span className="flex items-center gap-1.5 px-0.5 text-[13px] font-bold">
              <Icon name={option.icon} size={14} />
              {t(`themes.${option.id}`)}
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
};
