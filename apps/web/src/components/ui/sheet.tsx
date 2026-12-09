'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { cx } from './cx';
import { IconButton } from './button';
import type { SheetProps } from './ui.types';

// A dialog that slides up from the bottom on a phone and sits in the middle on a computer.
export const Sheet = ({ open, title, onClose, children, footer, wide = false }: SheetProps) => {
  const t = useTranslations('ui');
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
      // showModal focuses the first button, the close one, and paints a ring on it. A field marked
      // data-autofocus takes the focus where there is a mouse; on a phone the dialog itself does,
      // so no keyboard jumps up before the person reads the form.
      const field = dialog.querySelector<HTMLElement>('[data-autofocus]');

      if (field && window.matchMedia('(pointer: fine)').matches) {
        field.focus();
      } else {
        dialog.focus();
      }
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className={cx(
        'modal m-0 mt-auto outline-none max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-[24px] border border-border bg-surface p-0 text-foreground shadow-pop backdrop:bg-overlay backdrop:backdrop-blur-[2px] open:flex open:animate-sheet open:flex-col sm:m-auto sm:rounded-[24px]',
        wide ? 'sm:max-w-2xl' : 'sm:max-w-xl',
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-divider px-5 py-4">
        <h2 className="text-[17px] font-extrabold tracking-[-0.01em]">{title}</h2>
        <IconButton icon="close" label={t('close')} variant="ghost" onClick={onClose} />
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
      {footer && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-divider px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {footer}
        </div>
      )}
    </dialog>
  );
};
