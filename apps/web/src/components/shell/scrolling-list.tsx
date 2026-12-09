'use client';

import { useTranslations } from 'next-intl';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { Icon } from '../icon';
import { cx } from '../ui';
import type { ScrollHintProps, ScrollingListProps } from './shell.types';

// Whether a scrolling list has more above or below what shows, kept up to date as it scrolls or
// changes size.
const useScrollEdges = (ref: RefObject<HTMLElement | null>) => {
  const [edges, setEdges] = useState({ up: false, down: false });

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return undefined;
    }

    const measure = () => {
      const up = element.scrollTop > 2;
      const down = element.scrollTop + element.clientHeight < element.scrollHeight - 2;
      setEdges((now) => (now.up === up && now.down === down ? now : { up, down }));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    // Its content grows too (the week's goal loads in): the list's own box stays the same then.
    [...element.children].forEach((child) => {
      observer.observe(child);
    });
    element.addEventListener('scroll', measure, { passive: true });
    measure();

    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', measure);
    };
  }, [ref]);

  return edges;
};

// Scrolls to a place the list can reach: a phone's browser took a smooth scroll past either end
// literally, overshot and showed an empty band.
const scrollListTo = (list: HTMLElement, top: number, smooth: boolean) => {
  const end = list.scrollHeight - list.clientHeight;
  list.scrollTo({
    top: Math.min(Math.max(top, 0), Math.max(end, 0)),
    behavior: smooth ? 'smooth' : 'auto',
  });
};

const centreInList = (list: HTMLElement, item: Element, smooth: boolean) => {
  const listBox = list.getBoundingClientRect();
  const itemBox = item.getBoundingClientRect();
  const by = itemBox.top - listBox.top + itemBox.height / 2 - list.clientHeight / 2;
  scrollListTo(list, list.scrollTop + by, smooth);
};

// The shade and the round arrow at an end with more beyond it; the arrow scrolls the list on.
const ScrollHint = ({ list, direction, tone }: ScrollHintProps) => {
  const t = useTranslations('nav');

  return (
    <div
      className={cx(
        'pointer-events-none absolute inset-x-0 z-10 flex h-12 justify-center to-transparent',
        tone === 'sidebar' ? 'from-ink-mid' : 'from-surface',
        direction === 'up'
          ? 'top-0 items-start bg-linear-to-b'
          : 'bottom-0 items-end bg-linear-to-t',
      )}
    >
      <button
        type="button"
        aria-label={direction === 'up' ? t('scrollUp') : t('scrollDown')}
        onClick={() => {
          const element = list.current;

          if (element) {
            const by = element.clientHeight * 0.7;
            scrollListTo(element, element.scrollTop + (direction === 'up' ? -by : by), true);
          }
        }}
        className={cx(
          'pointer-events-auto grid size-7 animate-fade place-items-center rounded-full shadow-card transition-transform duration-200 hover:scale-110',
          tone === 'sidebar' ? 'sidebar-active text-white' : 'bg-chip text-foreground',
        )}
      >
        <Icon name="down" size={16} className={cx(direction === 'up' && 'rotate-180')} />
      </button>
    </div>
  );
};

// As in Chatalog: a list that scrolls when it does not fit, its scroll bar hidden; a shade and an
// arrow at an end with more beyond it say so. The chosen section comes to the middle: on a click,
// and whenever `centreOn` changes (another page, the phone's menu opened): smoothly once the list
// is on screen, at once when it has just appeared.
export const ScrollingList = ({ tone, className, centreOn, children }: ScrollingListProps) => {
  const list = useRef<HTMLDivElement>(null);
  const more = useScrollEdges(list);
  const shown = useRef<string>(undefined);

  useEffect(() => {
    const element = list.current;
    const current = element?.querySelector('[aria-current="page"]');

    if (element && current && centreOn !== undefined) {
      centreInList(element, current, shown.current !== undefined);
    }

    shown.current = centreOn;
  }, [centreOn]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={list}
        onClick={(event) => {
          const item = event.target instanceof Element ? event.target.closest('a') : null;

          if (item && list.current) {
            centreInList(list.current, item, true);
          }
        }}
        // Its scroll stays its own: at an end it neither drags the page nor bounces away.
        className={cx(
          'flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain no-scrollbar *:shrink-0',
          className,
        )}
      >
        {children}
      </div>
      {more.up && <ScrollHint list={list} direction="up" tone={tone} />}
      {more.down && <ScrollHint list={list} direction="down" tone={tone} />}
    </div>
  );
};
