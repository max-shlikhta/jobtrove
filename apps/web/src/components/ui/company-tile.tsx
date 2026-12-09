'use client';

import { useState } from 'react';
import { monogram } from '@/lib/monogram';
import { cx } from './cx';
import type { CompanyTileProps } from './ui.types';

const SIZES = {
  sm: 'size-8 rounded-[10px] text-[11.5px]',
  md: 'size-10 rounded-xl text-[13px]',
  lg: 'size-[46px] rounded-[14px] text-sm',
  xl: 'size-14 rounded-[17px] text-[17px]',
};

// The company's two letters on a gradient tile with a glossy top edge.
export const CompanyTile = ({ name, company, size = 'md', className }: CompanyTileProps) => {
  const { letters, tint } = monogram(name);
  const [shown, setShown] = useState<'loading' | 'logo' | 'none'>('loading');
  const logo = company?.website ? `/api/v1/companies/${company.id}/logo` : null;

  if (logo && shown !== 'none') {
    return (
      <span
        aria-hidden="true"
        className={cx(
          'relative flex shrink-0 items-center justify-center overflow-hidden border border-border bg-white',
          SIZES[size],
          className,
        )}
      >
        <img
          src={logo}
          alt=""
          loading="lazy"
          onLoad={() => {
            setShown('logo');
          }}
          onError={() => {
            setShown('none');
          }}
          className={cx('size-[72%] object-contain', shown === 'loading' && 'opacity-0')}
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cx(
        tint,
        'company-tile flex shrink-0 items-center justify-center font-extrabold tracking-[-0.02em]',
        SIZES[size],
        className,
      )}
    >
      {letters}
    </span>
  );
};
