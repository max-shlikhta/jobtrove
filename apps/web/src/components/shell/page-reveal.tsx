'use client';

import { useTranslations } from 'next-intl';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { usePendingLoads } from '@/lib/use-resource';
import { Spinner } from '../ui';
import type { PageWaitingProps } from './shell.types';

// The longest a page waits unseen for its first loads; whatever is still on the way then comes
// into a page already shown (with its grey placeholders).
const MOST_MS = 2500;
// A spinner only for a wait one notices: sooner, it would flash just before most pages come.
const SPINNER_AFTER_MS = 500;
// A load that starts once another is in starts within this.
const SETTLE_MS = 80;

// As in Chatalog: after a move to another tab, the page stays unseen until the loads it started
// are in, then shows at once and its blocks rise into place in one wave, instead of grey
// placeholders rising first and the real blocks rising again over them, pushing the page about.
// Its header stays: the title is in its place from the first frame.
export const usePageReveal = () => {
  const pathname = usePathname();
  const pending = usePendingLoads();
  const [route, setRoute] = useState(pathname);
  const [shown, setShown] = useState(false);
  const [slow, setSlow] = useState(false);

  if (route !== pathname) {
    setRoute(pathname);
    setShown(false);
    setSlow(false);
  }

  useEffect(() => {
    if (shown) {
      return undefined;
    }

    const most = setTimeout(() => {
      setShown(true);
    }, MOST_MS);
    const spinner = setTimeout(() => {
      setSlow(true);
    }, SPINNER_AFTER_MS);

    return () => {
      clearTimeout(most);
      clearTimeout(spinner);
    };
  }, [shown, route]);

  useEffect(() => {
    if (shown || pending > 0) {
      return undefined;
    }

    const settled = setTimeout(() => {
      setShown(true);
    }, SETTLE_MS);

    return () => {
      clearTimeout(settled);
    };
  }, [shown, pending]);

  // No spinner once the loads are in: the page is a moment from showing.
  return { shown, waiting: !shown && slow && pending > 0 };
};

// The spinner in the middle of the screen while a page waits unseen.
export const PageWaiting = ({ waiting }: PageWaitingProps) => {
  const t = useTranslations('nav');

  return waiting ? (
    <div
      role="status"
      aria-label={t('loading')}
      className="pointer-events-none fixed inset-0 z-10 grid place-items-center text-muted-foreground"
    >
      <Spinner className="size-6" />
    </div>
  ) : null;
};
