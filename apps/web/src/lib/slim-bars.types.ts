// The phone's header and tab bar slim down while a page is read on (slim-bars.ts).

// Where the page was at the last scroll, and how far it has gone in one direction since it turned.
export type SlimScroll = { lastY: number; down: number; up: number };

export type PageScroll = { scrollY: number; screenHeight: number; pageHeight: number };

// What a scroll asks of the bars: slim, full again, or nothing yet. At the page's end they stay
// as they are, an iPhone's bounce there is not a turn back.
export type SlimMove = 'slim' | 'full' | null;
