'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Icon } from '../icon';
import { cx } from './cx';
import type { FieldProps, InputProps, PasswordInputProps, TextareaProps } from './ui.types';

const fieldClass =
  'w-full rounded-[13px] border border-border-input bg-surface px-3.5 text-base font-medium text-foreground shadow-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus:border-accent focus:ring-3 focus:ring-ring';

export const Field = ({ label, hint, error, children, aside }: FieldProps) => {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13.5px] font-bold">
          {label}
        </label>
        {aside}
      </div>
      {children(id)}
      {error ? (
        <span className="text-[13px] font-semibold text-danger">{error}</span>
      ) : (
        hint && <span className="text-[13px] text-muted-foreground">{hint}</span>
      )}
    </div>
  );
};

export const Input = ({ className, ...props }: InputProps) => (
  <input {...props} className={cx(fieldClass, 'h-12', className)} />
);

export const Textarea = ({ className, ...props }: TextareaProps) => (
  <textarea {...props} className={cx(fieldClass, 'min-h-28 py-3 leading-relaxed', className)} />
);

// A password field with an eye that shows what was typed, so a long one can be checked on a phone.
export const PasswordInput = ({ className, ...props }: PasswordInputProps) => {
  const [shown, setShown] = useState(false);
  const t = useTranslations('ui');

  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} className={cx('pr-13', className)} />
      <button
        type="button"
        aria-label={shown ? t('hidePassword') : t('showPassword')}
        aria-pressed={shown}
        title={shown ? t('hidePassword') : t('showPassword')}
        onClick={() => {
          setShown((value) => !value);
        }}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-[13px] text-muted-foreground hover:text-foreground"
      >
        <Icon name={shown ? 'eye-off' : 'eye'} size={19} />
      </button>
    </div>
  );
};
