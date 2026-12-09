'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '../ui';
import { FULL_TRANSITION, SLIM_TRANSITION } from '@/lib/slim-bars';
import { useShell } from './shell-context';

// The logo at the top left of a phone. Each page draws its own header, so a logo inside it would be
// a new picture on every tab and blink while it is painted again; this one belongs to the shell and
// stays. It sits over the place the header keeps for it and moves with it: read on, the header goes
// up 16px and its left part comes down 8px at 80% size, so the logo goes up 8px at 80% size.
export const PhoneLogo = () => {
  const { slim } = useShell();
  const pathname = usePathname();
  const t = useTranslations('nav');

  // A vacancy has no phone header, so no logo either.
  if (/^\/vacancies\/[^/]+$/.test(pathname)) {
    return null;
  }

  // A tap on it goes home, to Огляд, as the sidebar's logo does.
  return (
    <Link
      href="/"
      aria-label={t('home')}
      style={{ transition: slim ? SLIM_TRANSITION : FULL_TRANSITION }}
      className={cx(
        'fixed top-[calc(env(safe-area-inset-top)+19px)] left-[18px] z-40 size-[38px] origin-left rounded-[11px] lg:hidden',
        slim && '-translate-y-2 scale-[0.8]',
      )}
    >
      <img
        src="/logo.png"
        alt=""
        width={38}
        height={38}
        className="size-[38px] rounded-[11px] shadow-[0_6px_14px_-6px_rgb(22_22_42/0.6)]"
      />
    </Link>
  );
};
