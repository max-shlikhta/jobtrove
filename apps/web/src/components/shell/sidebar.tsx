'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Icon } from '../icon';
import { Avatar, cx, GoalRing } from '../ui';

import { liveTokenCount } from '@/lib/api-tokens';
import { useSession } from '@/lib/session';
import { isProgressStage } from '@/lib/stages';
import type { NavItem } from './shell.types';
import { ScrollingList } from './scrolling-list';
import { useShell } from './shell-context';

export const Logo = ({ subtitle = true }: { subtitle?: boolean }) => {
  const t = useTranslations('nav');

  return (
    <span className="flex items-center gap-3">
      <img
        src="/logo.png"
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 rounded-[11px] shadow-[0_8px_18px_-8px_rgb(0_0_0/0.8)]"
      />
      <span className="flex flex-col">
        <span className="text-[20px] leading-tight font-extrabold tracking-[-0.03em]">
          Jobtrove
        </span>
        {subtitle && <span className="text-xs font-semibold text-ink-muted">{t('tagline')}</span>}
      </span>
    </span>
  );
};

// Which section a page belongs to: a vacancy opened from anywhere lights up the board.
export const useSection = () => {
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = params.get('tab');

  if (pathname === '/vacancies') {
    return tab === 'rejected' ? 'rejected' : tab === 'archived' ? 'archived' : 'all';
  }

  if (pathname === '/') {
    return 'overview';
  }

  if (pathname.startsWith('/board')) {
    return 'board';
  }

  if (pathname.startsWith('/calendar')) {
    return 'calendar';
  }

  if (pathname.startsWith('/help')) {
    return 'help';
  }

  if (pathname.startsWith('/integrations')) {
    return 'integrations';
  }

  if (pathname.startsWith('/profile')) {
    return 'profile';
  }

  return 'board';
};

export const useCounts = () => {
  const { stages } = useSession();
  const { summary } = useShell();
  const count = (predicate: (stageId: string) => boolean) =>
    summary?.stageCounts
      .filter((row) => predicate(row.stageId))
      .reduce((sum, row) => sum + row.count, 0);
  const kindOf = (id: string) => stages.find((stage) => stage.id === id);

  return {
    board: count((id) => {
      const stage = kindOf(id);
      return stage !== undefined && isProgressStage(stage);
    }),
    all: summary?.totalVacancies,
    calendar: summary?.eventsThisWeek,
    rejected: count((id) => kindOf(id)?.kind === 'rejected'),
    archived: count((id) => kindOf(id)?.kind === 'archived'),
  };
};

const NavLink = ({
  item,
  active,
  small = false,
}: {
  item: NavItem;
  active: boolean;
  small?: boolean;
}) => (
  <Link
    href={item.href}
    aria-current={active ? 'page' : undefined}
    className={cx(
      'flex items-center gap-3 rounded-xl px-3 transition-colors',
      small ? 'min-h-11 text-[14px] font-semibold' : 'min-h-11 text-[14.5px] font-bold',
      active ? 'sidebar-active text-white' : 'text-ink-soft hover:bg-white/6',
    )}
  >
    <Icon
      name={item.icon}
      size={small ? 18 : 19}
      className={active ? 'text-ink-accent' : 'text-ink-icon'}
    />
    <span>{item.label}</span>
    {item.highlight && (
      <span className="ml-auto size-2 rounded-full bg-[#34d399] shadow-[0_0_0_3px_rgb(52_211_153/0.18)]" />
    )}
    {item.count !== undefined &&
      (small ? (
        <span className="ml-auto text-xs font-bold text-ink-muted">{item.count}</span>
      ) : (
        <span
          className={cx(
            'ml-auto inline-flex h-[22px] min-w-[26px] items-center justify-center rounded-full px-2 text-xs font-extrabold',
            active ? 'bg-gold text-[#2b1b00]' : 'bg-white/8 text-[#c9cae6]',
          )}
        >
          {item.count}
        </span>
      ))}
  </Link>
);

const WeeklyGoal = () => {
  const { summary } = useShell();
  const t = useTranslations('goal');

  if (!summary) {
    return <div className="sidebar-panel h-[118px] animate-shimmer rounded-[18px]" />;
  }

  const { applied, goal } = summary.week;
  const share = goal > 0 ? applied / goal : 0;
  const left = Math.max(0, goal - applied);

  return (
    <Link
      href="/"
      className="sidebar-panel flex flex-col gap-3 rounded-[18px] p-4 hover:brightness-110"
    >
      <span className="flex items-center gap-3">
        <GoalRing share={share} label={`${String(Math.round(Math.min(1, share) * 100))}%`} />
        <span className="flex flex-col gap-0.5">
          <span className="text-[11px] font-extrabold tracking-[0.1em] text-ink-muted uppercase">
            {t('title')}
          </span>
          <span className="text-base font-extrabold text-white">
            {t('progress', { applied, goal })}
          </span>
        </span>
      </span>
      <span className="flex items-center gap-2 text-[13px] font-semibold text-ink-line">
        <Icon name="flame" size={16} className="text-gold" />
        {summary.streak > 0
          ? t('streak', { count: summary.streak })
          : left > 0
            ? t('left', { count: left })
            : t('reached')}
      </span>
    </Link>
  );
};

// At the foot: an invitation to connect an AI agent, which turns green once one is connected.
const AgentTip = ({ connected }: { connected: boolean }) => {
  const t = useTranslations('nav');

  return (
    <Link
      href="/integrations"
      className={cx(
        'mt-auto flex gap-2.5 rounded-2xl p-3.5 transition-[filter] hover:brightness-125',
        connected
          ? 'bg-[rgb(52_211_153/0.1)] shadow-[inset_0_0_0_1px_rgb(52_211_153/0.25)]'
          : 'bg-[rgb(91_100_255/0.14)] shadow-[inset_0_0_0_1px_rgb(143_151_255/0.22)]',
      )}
    >
      <span className="tile-gradient flex size-[30px] shrink-0 items-center justify-center rounded-[9px]">
        <Icon name="sparkle" size={16} />
      </span>
      <span className="flex flex-col gap-1 text-[13px] leading-[1.45] text-ink-line">
        {connected ? (
          <>
            <span className="flex items-center gap-1.5 font-extrabold text-[#8fd3ae]">
              <span className="size-2 rounded-full bg-[#34d399]" />
              {t('agentOn')}
            </span>
            {t('agentOnText')}
          </>
        ) : (
          <>
            {t('agentTip')}
            <span className="font-extrabold text-white">{t('agentConnect')}</span>
          </>
        )}
      </span>
    </Link>
  );
};

export const Sidebar = () => {
  const { user, signOut } = useSession();
  const { agents } = useShell();
  const connected = liveTokenCount(agents) > 0;
  const section = useSection();
  const counts = useCounts();
  const t = useTranslations('nav');

  const main: NavItem[] = [
    { href: '/', label: t('overview'), icon: 'overview' },
    { href: '/board', label: t('board'), icon: 'board', count: counts.board },
    { href: '/vacancies', label: t('allVacancies'), icon: 'list', count: counts.all },
    { href: '/calendar', label: t('calendar'), icon: 'calendar', count: counts.calendar },
  ];
  const lists: NavItem[] = [
    {
      href: '/vacancies?tab=rejected',
      label: t('rejected'),
      icon: 'rejected',
      count: counts.rejected,
    },
    {
      href: '/vacancies?tab=archived',
      label: t('archive'),
      icon: 'archive',
      count: counts.archived,
    },
  ];
  const keys = ['overview', 'board', 'all', 'calendar'];

  return (
    // Room at the foot: a browser shows a link's address over the bottom left corner.
    // As in Chatalog: the logo and the person stay in place, only what is between them scrolls.
    <aside className="sidebar sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col px-4 pt-[22px] pb-7 text-white lg:flex">
      <Link href="/" className="shrink-0 px-1.5 pb-[18px]" aria-label={t('home')}>
        <Logo />
      </Link>
      <div className="-mx-4 flex min-h-0 flex-1 flex-col">
        <ScrollingList tone="sidebar" className="gap-[22px] px-4 py-1" centreOn={section}>
          <nav aria-label={t('sections')} className="flex flex-col gap-1">
            {main.map((item, index) => (
              <NavLink key={item.href} item={item} active={section === keys[index]} />
            ))}
          </nav>
          <nav aria-label={t('lists')} className="flex flex-col gap-0.5">
            <span className="px-3 pb-1.5 text-[11px] font-extrabold tracking-[0.1em] text-ink-icon uppercase">
              {t('lists')}
            </span>
            {lists.map((item, index) => (
              <NavLink
                key={item.href}
                item={item}
                small
                active={section === (index === 0 ? 'rejected' : 'archived')}
              />
            ))}
          </nav>
          <nav aria-label={t('helpSection')} className="-mt-3 flex flex-col gap-0.5">
            <NavLink
              item={{
                href: '/integrations',
                label: t('ai'),
                icon: 'sparkle',
                highlight: connected,
              }}
              small
              active={section === 'integrations'}
            />
            <NavLink
              item={{ href: '/help', label: t('help'), icon: 'help' }}
              small
              active={section === 'help'}
            />
          </nav>
          <WeeklyGoal />
          <AgentTip connected={connected} />
        </ScrollingList>
      </div>
      <div className="mt-[18px] flex shrink-0 items-center gap-2.5 border-t border-white/8 px-1.5 pt-6">
        <Link
          href="/profile"
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl hover:opacity-90"
        >
          <Avatar size="sm" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-bold">{user.name ?? user.email}</span>
            <span className="truncate text-xs text-ink-muted">{user.headline ?? user.email}</span>
          </span>
        </Link>
        <button
          type="button"
          aria-label={t('signOut')}
          title={t('signOut')}
          onClick={() => {
            void signOut();
          }}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-icon hover:bg-white/6 hover:text-white"
        >
          <Icon name="logout" size={18} />
        </button>
      </div>
    </aside>
  );
};
