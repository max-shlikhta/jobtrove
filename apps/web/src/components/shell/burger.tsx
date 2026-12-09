'use client';

import { useTranslations } from 'next-intl';
import { cx } from '../ui';
import type { BurgerProps } from './shell.types';

// As in Chatalog: three lines that fold into a cross while the phone's menu is open. It is a tile
// like the search button beside it: the same size, edge and colour, its lines 18px wide.
export const Burger = ({ open, onClick }: BurgerProps) => {
  const t = useTranslations('nav');

  return (
    <button
      type="button"
      aria-label={open ? t('closeMenu') : t('menu')}
      aria-expanded={open}
      onClick={onClick}
      className="btn-secondary relative size-11 shrink-0 rounded-[14px] text-icon transition-[background,border-color] lg:hidden"
    >
      {[0, 1, 2].map((line) => (
        <span
          key={line}
          aria-hidden="true"
          className={cx(
            'absolute right-[12px] h-0.5 rounded-full bg-current transition-all duration-400 ease-[cubic-bezier(.7,0,.3,1)]',
            line === 0 && (open ? 'top-[20px] left-[12px] rotate-45' : 'top-[14px] left-[12px]'),
            line === 1 &&
              (open ? 'top-[20px] left-[12px] scale-x-[0.2] opacity-0' : 'top-[20px] left-[17px]'),
            line === 2 && (open ? 'top-[20px] left-[12px] -rotate-45' : 'top-[26px] left-[12px]'),
          )}
        />
      ))}
    </button>
  );
};
