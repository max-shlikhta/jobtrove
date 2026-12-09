'use client';

import { type KeyboardEvent, useId, useRef } from 'react';
import { Icon } from '../icon';
import { cx } from './cx';
import { StageDot } from './stage-pill';
import type { MenuProps, SelectProps } from './ui.types';
import { usePopover } from './use-popover';

const TRIGGERS = {
  button: 'btn-secondary h-11 rounded-[13px] px-3.5 text-[13.5px] font-bold',
  field:
    'h-12 w-full justify-between rounded-[13px] border border-border-input bg-surface px-3.5 text-base font-semibold',
  ink: 'h-10 rounded-[11px] border border-white/12 bg-white/8 px-3 text-[13.5px] font-bold text-white',
};

const panel =
  'absolute z-40 mt-2 flex max-h-80 min-w-56 animate-appear flex-col overflow-y-auto rounded-2xl border border-border bg-surface p-1.5 text-foreground shadow-pop [animation-duration:160ms]';

// Our own dropdown instead of the browser's <select>, which looks different on every system.
export const Select = ({
  label,
  value,
  options,
  onChange,
  icon,
  display,
  align = 'start',
  className,
  variant = 'button',
  prefix = false,
  disabled = false,
}: SelectProps) => {
  const { open, setOpen, close, root, trigger } = usePopover<HTMLDivElement>();
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  const current = options.find((option) => option.id === value);
  const text = display ?? current?.label ?? '';

  const focusOption = (index: number) => {
    const items = list.current?.querySelectorAll<HTMLButtonElement>('[role="option"]');
    items?.[(index + (items.length || 1)) % (items.length || 1)]?.focus();
  };

  const onListKey = (event: KeyboardEvent<HTMLUListElement>) => {
    const items = [...(list.current?.querySelectorAll('[role="option"]') ?? [])];
    const index = items.findIndex((item) => item === document.activeElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusOption(index + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusOption(index - 1);
    } else if (event.key === 'Tab') {
      close();
    }
  };

  return (
    <div ref={root} className={cx('relative', variant === 'field' && 'w-full', className)}>
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={prefix ? undefined : label}
        onClick={() => {
          setOpen(!open);
          requestAnimationFrame(() => {
            focusOption(
              Math.max(
                0,
                options.findIndex((option) => option.id === value),
              ),
            );
          });
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
            requestAnimationFrame(() => {
              focusOption(0);
            });
          }
        }}
        className={cx(
          'inline-flex items-center gap-2 whitespace-nowrap transition-[border-color] disabled:opacity-55',
          TRIGGERS[variant],
        )}
      >
        {icon && (
          <Icon
            name={icon}
            size={16}
            className={variant === 'ink' ? 'text-white/70' : 'text-icon'}
          />
        )}
        {current?.tone && variant !== 'ink' && <StageDot tone={current.tone} />}
        <span className="truncate">{prefix ? `${label}: ${text.toLowerCase()}` : text}</span>
        <Icon
          name="chevronDown"
          size={15}
          className={cx(
            'transition-transform',
            open && 'rotate-180',
            variant === 'ink' ? 'text-white/60' : 'text-muted-foreground',
          )}
        />
      </button>
      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          onKeyDown={onListKey}
          className={cx(panel, align === 'end' ? 'right-0' : 'left-0')}
        >
          {options.map((option) => (
            <li key={option.id} className="flex">
              <button
                type="button"
                role="option"
                aria-selected={option.id === value}
                onClick={() => {
                  onChange(option.id);
                  close(true);
                }}
                className="flex min-h-11 flex-1 items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-semibold outline-none not-disabled:hover:bg-chip focus-visible:bg-chip focus-visible:outline-none aria-selected:font-extrabold"
              >
                {option.tone && <StageDot tone={option.tone} />}
                <span className="flex-1">{option.label}</span>
                {option.id === value ? (
                  <Icon name="check" size={16} className="text-accent" />
                ) : (
                  option.hint && (
                    <span className="text-[12.5px] font-bold text-muted-foreground">
                      {option.hint}
                    </span>
                  )
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// A list of actions behind a button (the "⋯" menu).
export const Menu = ({
  label,
  items,
  onPick,
  trigger: triggerContent,
  align = 'end',
  triggerClassName,
}: MenuProps) => {
  const { open, setOpen, close, root, trigger } = usePopover<HTMLDivElement>();

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => {
          setOpen(!open);
        }}
        className={triggerClassName}
      >
        {triggerContent}
      </button>
      {open && (
        <div role="menu" className={cx(panel, align === 'end' ? 'right-0' : 'left-0')}>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => {
                close(true);
                onPick(item.id);
              }}
              className={cx(
                'flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-left text-[14px] font-semibold hover:bg-chip',
                item.danger && 'text-danger',
              )}
            >
              {item.icon && <Icon name={item.icon} size={16} />}
              <span className="flex-1">{item.label}</span>
              {item.hint && (
                <span className="text-[12.5px] font-bold text-muted-foreground">{item.hint}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
