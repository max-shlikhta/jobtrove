export type SearchHighlightProps = {
  // What to mark on the page; nothing is marked while it is empty.
  query: string;
  // Scroll to the first match once it is on the page and flash its block, as a phone's settings
  // do when a search result is opened. With `area`, a match inside [data-area=area] goes first.
  reveal?: boolean;
  area?: string | null | undefined;
};
