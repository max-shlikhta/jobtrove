'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Icon } from '../icon';
import { cx } from '../ui';
import { liveTokenCount } from '@/lib/api-tokens';
import { useShell } from '../shell/shell-context';

// The AI integrations have a page of their own; the profile keeps a way there with their state.
export const IntegrationsLinkCard = () => {
  const { agents } = useShell();
  const t = useTranslations('integrationsPage');
  const count = liveTokenCount(agents);

  return (
    <Link
      href="/integrations"
      className="claude-banner flex items-center gap-3.5 rounded-[20px] p-4 transition-[filter] hover:brightness-[0.98]"
    >
      <span className="tile-gradient flex size-11 shrink-0 items-center justify-center rounded-[13px] text-white">
        <Icon name="sparkle" size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-extrabold text-accent-ink">{t('title')}</span>
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-accent-ink-2">
          <span
            className={cx('size-2 rounded-full', count > 0 ? 'bg-success' : 'bg-border-strong')}
          />
          {count > 0 ? t('profileOn', { count }) : t('profileOff')}
        </span>
      </span>
      <Icon name="chevron" size={18} className="shrink-0 text-accent-text" />
    </Link>
  );
};
