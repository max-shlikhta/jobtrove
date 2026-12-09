'use client';

import { useEffect } from 'react';
import { findRanges, searchTerms } from '@/lib/search';
import type { SearchHighlightProps } from './search.types';

const SKIP = 'script, style, input, textarea, [data-no-found]';
const BLOCK = 'li, p, tr, details, section, article';
const SHOWN_MS = 4000;

const visible = (element: Element) => element.getClientRects().length > 0;

// Marks the query's words in the page (<main>) with the CSS Custom Highlight API, which paints
// over the text without changing the markup React keeps. It follows the page as it changes.
export const SearchHighlight = ({ query, reveal = false, area }: SearchHighlightProps) => {
  useEffect(() => {
    const terms = searchTerms(query);
    const root = document.querySelector('main');

    if (terms.length === 0 || !root || typeof CSS === 'undefined' || !('highlights' in CSS)) {
      return undefined;
    }

    let frame = 0;
    let fadeTimer = 0;
    let revealed = !reveal;

    // A text being edited (the latest note) cannot be painted over: its words are selected instead.
    const fieldsWithMatch = () =>
      [...root.querySelectorAll('textarea')].flatMap((field) => {
        const [first] = findRanges(field.value, terms);
        return first ? [{ field, first }] : [];
      });

    const revealFirst = (ranges: Range[]) => {
      const fields = fieldsWithMatch();
      const placed = [
        ...ranges.map((range) => range.startContainer.parentElement),
        ...fields.map((item) => item.field),
      ].filter((element): element is HTMLElement => element !== null);
      // A closed answer of the help is opened, so what was found in it can be seen.
      for (const element of placed) {
        const details = element.closest('details');

        if (details && !details.open && (!area || details.closest(`[data-area="${area}"]`))) {
          details.open = true;
        }
      }

      const shown = placed.filter(visible);
      const inArea = area
        ? shown.find((element) => element.closest(`[data-area="${area}"]`))
        : undefined;
      const target = inArea ?? shown[0];

      if (!target) {
        return false;
      }

      const field = fields.find((item) => item.field === target);

      if (field && window.matchMedia('(pointer: fine)').matches) {
        field.field.focus({ preventScroll: true });
        field.field.setSelectionRange(field.first[0], field.first[1]);
      }

      const block = target.closest(BLOCK) ?? target;
      const flash = getComputedStyle(document.documentElement).getPropertyValue('--found-flash');
      block.scrollIntoView({ behavior: 'smooth', block: 'center' });
      block.animate(
        [
          { backgroundColor: flash, boxShadow: `0 0 0 6px ${flash}` },
          { backgroundColor: 'transparent', boxShadow: '0 0 0 6px transparent' },
        ],
        { duration: 2200, delay: 250, easing: 'ease-out' },
      );
      return true;
    };

    const paint = () => {
      frame = 0;
      const ranges: Range[] = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) =>
          node.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
      });

      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node as Text;

        for (const [start, end] of findRanges(text.data, terms)) {
          const range = new Range();
          range.setStart(text, start);
          range.setEnd(text, end);
          ranges.push(range);
        }
      }

      CSS.highlights.set('found', new Highlight(...ranges));

      if (!revealed && (ranges.length > 0 || fieldsWithMatch().length > 0)) {
        revealed = revealFirst(ranges);

        if (revealed) {
          fadeTimer = window.setTimeout(stop, SHOWN_MS);
          // Any tap or key afterwards means it has been seen.
          window.addEventListener('pointerdown', stop, { once: true });
          window.addEventListener('keydown', stop, { once: true });
        }
      }
    };

    // An opened result is marked only for a moment, as on a phone; then the page is as usual and
    // its address loses ?find=, so a reload or a link to it shows nothing marked.
    const stop = () => {
      window.clearTimeout(fadeTimer);
      window.removeEventListener('pointerdown', stop);
      window.removeEventListener('keydown', stop);
      observer.disconnect();
      cancelAnimationFrame(frame);
      CSS.highlights.delete('found');
      const url = new URL(window.location.href);
      ['find', 'at', 'tab'].forEach((name) => {
        url.searchParams.delete(name);
      });
      window.history.replaceState(window.history.state, '', url);
    };

    const schedule = () => {
      frame ||= requestAnimationFrame(paint);
    };

    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true, characterData: true });

    return () => {
      window.clearTimeout(fadeTimer);
      window.removeEventListener('pointerdown', stop);
      window.removeEventListener('keydown', stop);
      observer.disconnect();
      cancelAnimationFrame(frame);
      CSS.highlights.delete('found');
    };
  }, [query, reveal, area]);

  return null;
};
