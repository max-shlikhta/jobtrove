'use client';

import { useEffect } from 'react';
import { APPEAR_TARGETS, APPEAR_TURN_MS, APPEAR_TURNS } from '@/lib/appear';

// Everything that comes into view comes in one way: a page's blocks and the rows and cards of
// every list rise into place the first time they are on screen, never before (a card already done
// below the screen would look static beside the ones rising) and never again. Those that come into
// view together go top to bottom in a short wave. It marks them (`data-seen`, `--appear-delay`);
// globals.css holds the motion and keeps them unseen until then.
export const AppearWatch = () => {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const root = document.documentElement;
    let batch: Element[] = [];
    let frame = 0;

    const reveal = () => {
      frame = 0;
      batch
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .forEach((element, turn) => {
          if (element instanceof HTMLElement) {
            element.style.setProperty(
              '--appear-delay',
              `${String(Math.min(turn, APPEAR_TURNS) * APPEAR_TURN_MS)}ms`,
            );
          }

          element.setAttribute('data-seen', '');
        });
      batch = [];
    };

    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          seen.unobserve(entry.target);
          batch.push(entry.target);
        }
      }

      if (batch.length > 0 && frame === 0) {
        frame = requestAnimationFrame(reveal);
      }
    });

    const watch = (node: Element) => {
      const found = node.matches(APPEAR_TARGETS) ? [node] : [];
      found.push(...node.querySelectorAll(APPEAR_TARGETS));

      for (const element of found) {
        seen.observe(element);
      }
    };

    const added = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) {
            watch(node);
          }
        }
      }
    });

    watch(document.body);
    added.observe(document.body, { childList: true, subtree: true });
    root.classList.add('appear-watch');

    return () => {
      root.classList.remove('appear-watch');
      added.disconnect();
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return null;
};
