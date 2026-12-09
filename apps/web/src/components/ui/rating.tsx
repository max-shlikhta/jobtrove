'use client';

import { useTranslations } from 'next-intl';
import { Icon } from '../icon';
import { cx } from './cx';
import type { RatingProps } from './ui.types';

// One to five stars; pressing the picked star again keeps it (a rating is not cleared by a slip).
export const Rating = ({ value, onChange, size = 16, label }: RatingProps) => {
  const t = useTranslations('ui');
  const name = label ?? t('rating');

  return onChange ? (
    <div role="radiogroup" aria-label={name} className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={t('stars', { count: star })}
          onClick={() => {
            onChange(star);
          }}
          className="flex size-11 items-center justify-center rounded-xl hover:bg-chip"
        >
          <Icon
            name="star"
            size={size + 6}
            className={cx(
              value !== null && star <= value
                ? 'fill-gold text-gold'
                : 'fill-transparent text-border-strong',
            )}
          />
        </button>
      ))}
    </div>
  ) : (
    <span
      role="img"
      aria-label={`${name}: ${t('stars', { count: value ?? 0 })}`}
      className="inline-flex items-center gap-0.5"
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Icon
          key={star}
          name="star"
          size={size}
          className={cx(
            value !== null && star <= value ? 'fill-gold text-gold' : 'fill-track text-track',
          )}
        />
      ))}
    </span>
  );
};
