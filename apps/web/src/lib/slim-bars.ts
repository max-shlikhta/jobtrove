import type { PageScroll, SlimMove, SlimScroll } from './slim-bars.types';

// As in Chatalog: near the top the bars are full; reading on slims them; a small turn back brings
// them back at once. A finger's wobble moves a page a few pixels, so going needs a real move.
const AT_TOP = 64;
const AT_END = 24;
const SLIM_AFTER = 16;
const FULL_AFTER = 6;

export const restingScroll = (scrollY: number): SlimScroll => ({ lastY: scrollY, down: 0, up: 0 });

export const nextSlim = (
  state: SlimScroll,
  { scrollY, screenHeight, pageHeight }: PageScroll,
): { state: SlimScroll; move: SlimMove } => {
  if (scrollY <= AT_TOP) {
    return { state: restingScroll(scrollY), move: 'full' };
  }

  if (scrollY + screenHeight >= pageHeight - AT_END) {
    return { state: restingScroll(scrollY), move: null };
  }

  const by = scrollY - state.lastY;

  // A jump of more than a screen is the page being put somewhere, not a finger.
  if (Math.abs(by) > screenHeight) {
    return { state: restingScroll(scrollY), move: null };
  }

  if (by > 0) {
    const down = state.down + by;
    return { state: { lastY: scrollY, down, up: 0 }, move: down >= SLIM_AFTER ? 'slim' : null };
  }

  if (by < 0) {
    const up = state.up - by;
    return { state: { lastY: scrollY, down: 0, up }, move: up >= FULL_AFTER ? 'full' : null };
  }

  return { state, move: null };
};

// One smooth curve both ways, coming back quicker (Chatalog's tab-ride.ts). Tailwind's translate-*
// and scale-* set the `translate` and `scale` properties, not `transform`, so those are the ones
// that move; phones run them off the page's own thread.
const motion = (ms: number) =>
  ['translate', 'scale', 'opacity', 'border-color']
    .map((property) => `${property} ${String(ms)}ms cubic-bezier(0.4, 0, 0.6, 1)`)
    .join(', ');

export const SLIM_TRANSITION = motion(400);
export const FULL_TRANSITION = motion(250);
