'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Icon } from '../icon';
import { cx } from './cx';
import type { ClearButtonProps, SearchProps } from './ui.types';

// The search field: its cross (or Esc) empties it; its Cmd+K badge opens the quick search.
export const Search = ({
  value,
  onChange,
  placeholder,
  className,
  onPalette,
  onSubmit,
}: SearchProps) => {
  const t = useTranslations('ui');
  const [mac] = useState(
    () => typeof navigator === 'undefined' || /Mac|iPhone|iPad/.test(navigator.userAgent),
  );
  const input = useRef<HTMLInputElement>(null);

  return (
    <label
      className={cx(
        'flex h-11 items-center gap-2.5 rounded-[13px] border border-border-input bg-surface pr-2 pl-3.5 shadow-xs transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-3 focus-within:ring-ring',
        className,
      )}
    >
      <Icon name="search" size={17} className="text-muted-foreground" />
      <input
        ref={input}
        type="search"
        aria-label={t('search')}
        placeholder={placeholder ?? t('searchPlaceholder')}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            onSubmit?.(value);
          } else if (event.key === 'Escape' && value) {
            event.preventDefault();
            onChange('');
          }
        }}
        className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-[15px] [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <ClearButton
          onClear={() => {
            onChange('');
            input.current?.focus();
          }}
        />
      )}
      {onPalette && (
        <button
          type="button"
          title={t('palette')}
          onClick={(event) => {
            event.preventDefault();
            onPalette();
          }}
          className="hidden h-[26px] items-center rounded-[7px] border border-border-input bg-chip px-2 font-sans text-xs font-bold text-muted-foreground hover:text-foreground lg:inline-flex"
        >
          {mac ? '⌘K' : 'Ctrl K'}
        </button>
      )}
    </label>
  );
};

// The round cross that empties a search field, as on a phone.
export const ClearButton = ({ onClear }: ClearButtonProps) => {
  const t = useTranslations('ui');

  return (
    <button
      type="button"
      aria-label={t('clear')}
      onClick={(event) => {
        event.preventDefault();
        onClear();
      }}
      className="-mr-1 flex size-9 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground"
    >
      <span className="flex size-5 items-center justify-center rounded-full bg-chip">
        <Icon name="close" size={12} strokeWidth={2.6} />
      </span>
    </button>
  );
};
