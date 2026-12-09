'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useLocaleOptions, useSwitchLocale } from '@/lib/locale';
import { Icon } from './icon';
import { cx, Menu, Segmented } from './ui';

// The language behind a small button with its code. Signed in, `onChange` also keeps the choice
// in the profile; before signing in it stays in this browser. Hidden while there is one language.
export const LanguageSwitch = ({
  onChange,
  className,
  align = 'end',
}: {
  onChange?: ((code: string) => void) | undefined;
  className?: string | undefined;
  align?: 'start' | 'end';
}) => {
  const t = useTranslations('language');
  const locale = useLocale();
  const options = useLocaleOptions();
  const switchLocale = useSwitchLocale();

  if (options.length < 2) {
    return null;
  }

  return (
    <Menu
      label={t('label')}
      align={align}
      items={options.map((option) => ({
        id: option.code,
        label: option.name,
        icon: option.code === locale ? 'check' : undefined,
        hint: option.code.toUpperCase(),
      }))}
      onPick={(code) => {
        (onChange ?? switchLocale)(code);
      }}
      trigger={
        <>
          <Icon name="globe" size={17} />
          <span>{locale.toUpperCase()}</span>
        </>
      }
      triggerClassName={cx(
        'btn-secondary inline-flex h-11 shrink-0 items-center gap-1.5 rounded-[13px] px-3 text-[13px] font-extrabold text-icon',
        className,
      )}
    />
  );
};

// The languages side by side, for the phone's menu and the profile, where a dropdown has no room.
export const LanguagePicker = ({
  onChange,
  className,
}: {
  onChange: (code: string) => void;
  className?: string | undefined;
}) => {
  const t = useTranslations('language');
  const locale = useLocale();
  const options = useLocaleOptions();

  if (options.length < 2) {
    return null;
  }

  return (
    <Segmented
      label={t('label')}
      value={locale}
      options={options.map((option) => ({ id: option.code, label: option.name }))}
      onChange={onChange}
      className={className}
    />
  );
};
