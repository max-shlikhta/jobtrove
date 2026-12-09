import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { ApiError } from './api';
import type { AddedBy, EventType, Stage, VacancyEvent } from './types';

// What a person adds themselves, in the order the form offers them.
export const USER_EVENT_TYPES: EventType[] = [
  'interview',
  'message',
  'task',
  'applied',
  'offer',
  'rejection',
  'other',
];

// The API answers in English; each answer a person may see has its own message (errors.api).
const API_MESSAGES = {
  'Wrong email or password': 'wrongPassword',
  'An account with this email already exists': 'emailTaken',
  'Sign-up is closed': 'signupClosed',
  'This vacancy is already saved': 'duplicateVacancy',
  'Current password is wrong': 'wrongCurrentPassword',
  'Too many failed attempts: try again in 15 minutes': 'tooManyAttempts',
  'Not signed in': 'notSignedIn',
  'Telegram does not know this bot token': 'telegramToken',
  'Write /start to the bot first': 'telegramStart',
  'Add the bot token first': 'telegramNoToken',
  'Telegram did not answer': 'telegramDown',
  'Wrong code': 'wrongCode',
  'Sign in again': 'codeExpired',
  'Two-factor sign-in is already on': 'twoFactorOn',
  'The connection request expired: start again in the app': 'connectExpired',
  'At most 10 keys: revoke one first': 'tooManyKeys',
} as const;

const GOOGLE_REASONS = [
  'no_account',
  'email_not_verified',
  'linked_to_another_google_account',
  'access_denied',
] as const;

const apiKey = (message: string) =>
  Object.hasOwn(API_MESSAGES, message)
    ? API_MESSAGES[message as keyof typeof API_MESSAGES]
    : undefined;

// The app's words for errors, events and who added what: `const labels = useLabels()`.
export const useLabels = () => {
  const t = useTranslations('errors');
  const events = useTranslations('events');

  return useMemo(
    () => ({
      errorMessage: (error: unknown) => {
        if (!(error instanceof ApiError)) {
          return t('generic');
        }

        if (error.code === 'NETWORK_ERROR') {
          return t('network');
        }

        const key = apiKey(error.message);

        if (key) {
          return t(`api.${key}`);
        }

        return error.code === 'VALIDATION_ERROR' ? t('validation') : t('generic');
      },

      fieldError: (error: unknown, field: string) =>
        error instanceof ApiError && error.details.some((detail) => detail.path === field)
          ? t('field')
          : undefined,

      googleErrorMessage: (reason: string) => {
        const known = GOOGLE_REASONS.find((value) => value === reason);
        return known ? t(`google.${known}`) : t('google.failed');
      },

      eventLabel: (type: EventType) => events(`types.${type}`),

      // A timeline record's title. A stage move shows the stage's name as it is now (a stage
      // renamed later, or the app switched to another language), else the name it had then.
      eventTitle: (event: VacancyEvent, stages: Stage[] = []) => {
        if (event.type === 'stage') {
          const stage = stages.find((found) => found.id === event.stageId);
          return events('stageTitle', { name: stage?.name ?? event.title });
        }

        if (event.type === 'created') {
          return event.title === 'Added from the inbox'
            ? events('addedByClaude')
            : event.title === 'Added by an AI agent'
              ? events('addedByAgent')
              : events('added');
        }

        return event.title;
      },

      // Who added a vacancy on the person's behalf, for the «Додав …» marks; nobody when they did.
      addedByName: (addedBy: AddedBy) =>
        addedBy === 'inbox' ? 'Claude' : addedBy === 'api' ? events('agent') : null,
    }),
    [t, events],
  );
};
