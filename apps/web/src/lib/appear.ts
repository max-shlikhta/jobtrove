// What comes in by itself as it comes into view (components/appear-watch.tsx, globals.css): a
// page's top blocks (`.page-motion`, the app's page area) and the rows and cards of every list
// (`.appear-list`). Not a list's own box (its rows come in instead), the page head (`data-static`),
// dialogs, what is fixed to the screen, or what has an animation of its own (grey placeholders,
// pop-overs).
export const APPEAR_TARGETS =
  ':is(.page-motion > *, .appear-list > *):not(dialog, header, .fixed, .appear-list, [data-static], [class*="animate-"], [data-seen])';

// A wave: each next one 30 ms later, the eleventh and later together.
export const APPEAR_TURN_MS = 30;
export const APPEAR_TURNS = 10;
