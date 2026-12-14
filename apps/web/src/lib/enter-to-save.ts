import type { KeyboardEvent } from 'react';

// Enter saves a multi-line field with a keyboard (Shift+Enter is a new line); on a touch screen
// Enter stays a new line, since there is no Shift to reach for, and the field saves on leaving it.
export const enterToSave = (event: KeyboardEvent<HTMLTextAreaElement>, save: () => void) => {
  if (
    event.key !== 'Enter' ||
    event.shiftKey ||
    event.nativeEvent.isComposing ||
    !window.matchMedia('(pointer: fine)').matches
  ) {
    return;
  }

  event.preventDefault();
  save();
};
