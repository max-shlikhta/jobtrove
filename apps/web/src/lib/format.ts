import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import type { VacancySummary, WorkFormat } from './types';

const TIME_ZONE = 'Europe/Kyiv';
const DAY_MS = 24 * 60 * 60 * 1000;

const kyivDay = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

const dayDiff = (date: Date, now = new Date()) =>
  Math.round((Date.parse(kyivDay(date)) - Date.parse(kyivDay(now))) / DAY_MS);

// Value for <input type="datetime-local"> in Kyiv time, and back.
export const toLocalInput = (value: string | null) => {
  if (!value) {
    return '';
  }

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);

// Value for <input type="date"> (the local day of a moment), and today's.
export const toDayInput = (value: string | Date) =>
  toLocalInput(new Date(value).toISOString()).slice(0, 10);

export const todayInput = () => toDayInput(new Date());

// A picked day as a moment: kept as it was when the day did not change, now for today, otherwise
// noon of that day, so the event stays on the day it was picked for in any time zone nearby.
export const fromDayInput = (day: string, current?: string) => {
  if (current && toDayInput(current) === day) {
    return current;
  }

  return day === todayInput()
    ? new Date().toISOString()
    : new Date(`${day}T12:00:00`).toISOString();
};

export const isToday = (value: string | Date) => dayDiff(new Date(value)) === 0;

export const daysFromToday = (value: string | Date) => dayDiff(new Date(value));

export const daysSince = (value: string | Date) => Math.max(0, -dayDiff(new Date(value)));

export const kyivDayKey = (value: string | Date) => kyivDay(new Date(value));

// "23:59" in Kyiv time whatever the language, for checks rather than display.
export const kyivTimeKey = (value: string | Date) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(value));

const CURRENCY_SIGNS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  UAH: '₴',
  GBP: '£',
  PLN: 'zł ',
};

const capitalize = (text: string) => text.replace(/^./, (letter) => letter.toUpperCase());

// Dates, amounts and counts in the app's language: `const format = useFormat()`.
export const useFormat = () => {
  const locale = useLocale();
  const t = useTranslations('format');

  return useMemo(() => {
    const dateFormat = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, ...options });
    // Always on a 24-hour clock, as the app's times have been.
    const timeFormat = dateFormat({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const amount = (value: number) => new Intl.NumberFormat(locale).format(value);

    const time = (value: string | Date) => timeFormat.format(new Date(value));

    const day = (value: string | Date) =>
      dateFormat({ day: 'numeric', month: 'long' }).format(new Date(value));

    // "сьогодні", "завтра", "11 грудня"
    const relativeDay = (date: Date) => {
      const diff = dayDiff(date);
      return diff === 0
        ? t('today')
        : diff === 1
          ? t('tomorrow')
          : diff === -1
            ? t('yesterday')
            : day(date);
    };

    const days = (count: number) => t('days', { count });

    // "3 дні тому", "сьогодні"
    const ago = (value: string | Date) => {
      const diff = -dayDiff(new Date(value));
      return diff <= 0 ? t('today') : diff === 1 ? t('yesterday') : t('daysAgo', { count: diff });
    };

    const workFormat = (value: WorkFormat) => t(`workFormats.${value}`);

    return {
      // "$3 000": the filters' dollar steps.
      usd: (value: number) => `$${amount(value)}`,
      time,
      day,
      days,
      ago,
      workFormat,

      shortDay: (value: string | Date) =>
        dateFormat({ day: 'numeric', month: 'short' }).format(new Date(value)).replace('.', ''),

      // "Середа, 9 грудня"
      today: () =>
        capitalize(
          dateFormat({ weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()),
        ),

      // "Ср, 9 грудня"
      shortToday: () =>
        capitalize(
          dateFormat({ weekday: 'short', day: 'numeric', month: 'long' }).format(new Date()),
        ),

      // "сьогодні, 16:00", "завтра, 11:00", "11 грудня, 10:30"
      when: (value: string | Date, withTime = true) => {
        const date = new Date(value);
        return withTime
          ? t('dayAtTime', { day: relativeDay(date), time: time(date) })
          : relativeDay(date);
      },

      // "через 2 год 40 хв", "через 15 хв"; null once it has started.
      countdown: (value: string | Date, now = new Date()) => {
        const minutes = Math.round((new Date(value).getTime() - now.getTime()) / 60_000);

        if (minutes <= 0) {
          return null;
        }

        const hours = Math.floor(minutes / 60);
        const rest = minutes % 60;
        return hours > 0
          ? rest > 0
            ? t('inHoursMinutes', { hours, minutes: rest })
            : t('inHours', { hours })
          : t('inMinutes', { minutes: rest });
      },

      // "5 хв тому", "2 год тому", then days as `ago`.
      recent: (value: string | Date, now = new Date()) => {
        const minutes = Math.round((now.getTime() - new Date(value).getTime()) / 60_000);

        if (minutes < 1) {
          return t('justNow');
        }

        if (minutes < 60) {
          return t('minutesAgo', { minutes });
        }

        if (minutes < 24 * 60 && isToday(value)) {
          return t('hoursAgo', { hours: Math.floor(minutes / 60) });
        }

        return ago(value);
      },

      monthYear: (value: Date) =>
        capitalize(dateFormat({ month: 'long', year: 'numeric' }).format(value).replace(' р.', '')),

      weekday: (value: string | Date, style: 'short' | 'long' = 'short') =>
        dateFormat({ weekday: style }).format(new Date(value)),

      // "9 December 2026": when an account was made.
      fullDay: (value: string | Date) =>
        dateFormat({ day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value)),

      // Monday to Sunday, short, for the heads of week grids.
      weekdays: () =>
        Array.from({ length: 7 }, (_, index) =>
          dateFormat({ weekday: 'short' }).format(new Date(Date.UTC(2024, 0, 1 + index, 12))),
        ),

      // "3 more" under a full month cell.
      more: (count: number) => t('more', { count }),

      fileSize: (bytes: number) =>
        bytes < 1024
          ? t('bytes', { size: bytes })
          : bytes < 1024 * 1024
            ? t('kilobytes', { size: Math.round(bytes / 1024) })
            : t('megabytes', {
                size: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
                  bytes / 1024 / 1024,
                ),
              }),

      salary: (
        vacancy: Pick<
          VacancySummary,
          'salaryMin' | 'salaryMax' | 'salaryCurrency' | 'salaryPeriod'
        >,
      ) => {
        const { salaryMin: min, salaryMax: max } = vacancy;

        if (min === null && max === null) {
          return null;
        }

        const currency = vacancy.salaryCurrency ?? 'USD';
        const sign = CURRENCY_SIGNS[currency] ?? `${currency} `;
        const money = (value: number) => `${sign}${amount(value)}`;
        const range =
          min !== null && max !== null && min !== max
            ? `${money(min)}–${amount(max)}`
            : min !== null && max === null
              ? t('salaryFrom', { amount: money(min) })
              : min === null && max !== null
                ? t('salaryTo', { amount: money(max) })
                : money(min ?? 0);
        return vacancy.salaryPeriod && vacancy.salaryPeriod !== 'month'
          ? t(`per.${vacancy.salaryPeriod}`, { salary: range })
          : range;
      },

      vacancyMeta: (vacancy: Pick<VacancySummary, 'workFormat' | 'location' | 'source'>) =>
        [
          vacancy.workFormat && workFormat(vacancy.workFormat),
          vacancy.workFormat !== 'remote' ? vacancy.location : null,
          vacancy.source,
        ]
          .filter(Boolean)
          .join(' · '),
    };
  }, [locale, t]);
};
