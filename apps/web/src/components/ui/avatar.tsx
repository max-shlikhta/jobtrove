'use client';

import { useSession } from '@/lib/session';
import { cx } from './cx';
import type { AvatarProps } from './ui.types';

const SIZES = {
  sm: 'size-[38px] text-[15px]',
  md: 'size-10 text-[15px]',
  // The phone's header: as tall as the buttons beside it.
  header: 'size-11 text-[16px]',
  lg: 'size-14 text-[22px]',
};

// The person's Google photo, or their first letter on a gold tile.
export const Avatar = ({ size = 'md' }: AvatarProps) => {
  const { user } = useSession();
  const letter = (user.name ?? user.email).slice(0, 1).toUpperCase();

  return user.avatarUrl ? (
    // Google's photo: an outside address, so a plain <img>, not next/image.
    <img
      src={user.avatarUrl}
      alt=""
      referrerPolicy="no-referrer"
      className={cx(SIZES[size], 'shrink-0 rounded-full object-cover')}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cx(
        SIZES[size],
        'flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(145deg,#ffd27a,#e08a00)] font-extrabold text-[#2b1b00] shadow-[inset_0_1px_0_rgb(255_255_255/0.5)]',
      )}
    >
      {letter}
    </span>
  );
};
