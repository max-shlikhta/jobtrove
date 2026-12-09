'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Icon } from '../icon';
import { cx } from '../ui';
import { usePopover } from '../ui/use-popover';
import { daysSince, useFormat } from '@/lib/format';
import type { Dashboard } from '@/lib/types';
import { useShell } from './shell-context';

export { ThemeToggle } from '../theme-toggle';

// What needs attention, behind the bell; the dot shows there is something.
export const Notifications = () => {
  const { summary } = useShell();
  const { open, setOpen, close, root, trigger } = usePopover<HTMLDivElement>();
  const items = summary?.attention ?? [];
  const t = useTranslations('attention');
  const format = useFormat();
  const reason = (item: Dashboard['attention'][number]) =>
    item.reason === 'overdue'
      ? item.at
        ? t('overdueAt', { when: format.when(item.at) })
        : t('overdue')
      : item.reason === 'silent'
        ? t('silent', { days: item.at ? format.days(daysSince(item.at)) : '' })
        : t('notApplied', { ago: item.at ? format.ago(item.at) : '' });

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={items.length > 0 ? t('bellCount', { count: items.length }) : t('bell')}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
        className="btn-secondary relative flex size-11 items-center justify-center rounded-[13px] text-icon"
      >
        <Icon name="bell" size={18} />
        {items.length > 0 && (
          <span className="absolute top-2.5 right-[11px] size-2 rounded-full bg-gold-deep ring-2 ring-surface" />
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 flex w-[340px] max-w-[calc(100vw-2rem)] animate-appear flex-col gap-1 rounded-2xl border border-border bg-surface p-2 shadow-pop [animation-duration:160ms]">
          <span className="px-2.5 pt-1.5 pb-1 text-[12px] font-extrabold tracking-[0.08em] text-muted-foreground uppercase">
            {t('title')}
          </span>
          {items.length === 0 ? (
            <p className="px-2.5 pb-2 text-[13.5px] text-muted-foreground">{t('empty')}</p>
          ) : (
            items.map((item) => (
              <Link
                key={`${item.vacancyId}-${item.reason}`}
                href={`/vacancies/${item.vacancyId}`}
                onClick={() => {
                  close();
                }}
                className="flex items-start gap-3 rounded-xl p-2.5 hover:bg-chip"
              >
                <Icon
                  name={item.reason === 'not_applied' ? 'sparkle' : 'alert'}
                  size={16}
                  className={cx(
                    'mt-0.5',
                    item.reason === 'not_applied' ? 'text-accent' : 'text-warning',
                  )}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[13.5px] font-bold">
                    {item.company} · {item.title}
                  </span>
                  <span className="text-[12.5px] font-semibold text-muted-foreground">
                    {reason(item)}
                  </span>
                </span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
};
