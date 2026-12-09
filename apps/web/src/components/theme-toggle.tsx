'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { applyTheme } from '@/lib/theme';
import { IconButton } from './ui';

// The theme is on <html data-theme> (set before the page paints); this follows it as it changes.
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => {
    observer.disconnect();
  };
};

const isDark = () => document.documentElement.dataset.theme === 'dark';

// Light or dark in one tap; "as the system" stays in the profile. Works before signing in too.
export const ThemeToggle = ({ className }: { className?: string }) => {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const t = useTranslations('theme');

  return (
    <IconButton
      icon={dark ? 'sun' : 'moon'}
      label={dark ? t('toLight') : t('toDark')}
      className={className}
      onClick={() => {
        applyTheme(dark ? 'light' : 'dark');
      }}
    />
  );
};
