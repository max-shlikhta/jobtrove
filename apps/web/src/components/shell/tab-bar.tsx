'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '../icon';
import { cx } from '../ui';
import type { NavItem } from './shell.types';
import { useShell } from './shell-context';
import { FULL_TRANSITION, SLIM_TRANSITION } from '@/lib/slim-bars';
import { useSection } from './sidebar';

const LEFT = [
  { key: 'overview', href: '/', icon: 'overview' },
  { key: 'board', href: '/board', icon: 'board' },
] as const;
const RIGHT = [
  { key: 'calendar', href: '/calendar', icon: 'calendar' },
  { key: 'all', href: '/vacancies', icon: 'list' },
] as const;

const Tab = ({
  item,
  active,
  slim,
  transition,
}: {
  item: NavItem;
  active: boolean;
  slim: boolean;
  transition: string;
}) => (
  <Link
    href={item.href}
    aria-current={active ? 'page' : undefined}
    className={cx(
      'flex min-h-12 flex-1 flex-col items-center justify-center gap-[3px] rounded-2xl text-[11px]',
      active ? 'font-extrabold text-primary-2' : 'font-bold text-muted-foreground',
    )}
  >
    {/* Slim, the label goes and the icon moves down to the middle of the shorter bar. */}
    <span style={{ transition }} className={cx('flex', slim && 'translate-y-[9.5px]')}>
      <Icon name={item.icon} size={22} strokeWidth={active ? 2.1 : 1.9} />
    </span>
    <span style={{ transition }} className={cx('origin-top', slim && 'scale-75 opacity-0')}>
      {item.label}
    </span>
  </Link>
);

// The phone's frosted tab bar, with the raised button that adds a vacancy by its link.
export const TabBar = () => {
  const section = useSection();
  const { openAdd, slim } = useShell();
  const pathname = usePathname();
  const t = useTranslations('nav');
  const transition = slim ? SLIM_TRANSITION : FULL_TRANSITION;

  // A vacancy has its own bar at the bottom: «Перенести» and «Крок виконано».
  if (/^\/vacancies\/[^/]+$/.test(pathname)) {
    return null;
  }

  return (
    // The bar keeps its place above the phone's home indicator: two thirds of the safe area, at
    // least 8px where it has none. Read on, it only gets shorter towards that bottom: its labels
    // fade, the icons sit in its middle, and the add button comes down with it, a little smaller.
    <nav
      aria-label={t('sections')}
      style={{
        transition: [
          `height ${slim ? '400ms' : '250ms'} cubic-bezier(0.4, 0, 0.6, 1)`,
          transition,
        ].join(', '),
      }}
      className={cx(
        'frosted fixed inset-x-3 bottom-[max(8px,calc(env(safe-area-inset-bottom)*0.65))] z-30 flex items-center gap-0.5 rounded-[24px] px-2 lg:hidden',
        slim ? 'h-[52px]' : 'h-[68px]',
      )}
    >
      {LEFT.map((item) => (
        <Tab
          key={item.key}
          item={{ ...item, label: t(item.key) }}
          active={section === item.key}
          slim={slim}
          transition={transition}
        />
      ))}
      <span
        style={{ transition }}
        className={cx('flex flex-1 origin-bottom justify-center', slim && 'scale-90')}
      >
        <button
          type="button"
          aria-label={t('addByLink')}
          onClick={() => {
            openAdd();
          }}
          className="-mt-[22px] flex size-14 items-center justify-center rounded-[19px] bg-[linear-gradient(160deg,#6b73ff,#3d45e8)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_12px_24px_-8px_rgb(61_69_232/0.8),0_0_0_5px_var(--background)] active:scale-95"
        >
          <Icon name="plus" size={26} strokeWidth={2.4} />
        </button>
      </span>
      {RIGHT.map((item) => (
        <Tab
          key={item.key}
          item={{ ...item, label: t(item.key) }}
          active={section === item.key}
          slim={slim}
          transition={transition}
        />
      ))}
    </nav>
  );
};
