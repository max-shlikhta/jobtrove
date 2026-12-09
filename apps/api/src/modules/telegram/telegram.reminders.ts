import { Op } from 'sequelize';
import { env } from '../../config/env.js';
import { translate } from '../../shared/i18n.js';
import { logger, serializeError } from '../../shared/logger.js';
import { User } from '../auth/user.model.js';
import { calendarService } from '../calendar/calendar.service.js';
import type { CalendarItem } from '../calendar/calendar.types.js';
import { brandConnectedBots } from './telegram.avatar.js';
import { TelegramReminder } from './telegram-reminder.model.js';
import { telegramService } from './telegram.service.js';

const MINUTE_MS = 60 * 1000;
// An interview or a step is reminded of this long before it.
const AHEAD_MS = 60 * MINUTE_MS;
const DIGEST_HOUR = 9;

const kyivHour = (at: Date) =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Kyiv',
      hour: 'numeric',
      hourCycle: 'h23',
    }).format(at),
  );
const kyivDay = (at: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(at);
const kyivTime = (at: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Kyiv',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);

const line = (item: CalendarItem) =>
  `${kyivTime(item.at)} · ${item.title}${item.company ? ` · ${item.company}` : ''}`;

const link = (item: CalendarItem) => `${env.APP_URL}/vacancies/${item.vacancyId}`;

// Sends once per key: the row is written first, so two passes at once cannot both send.
const once = async (user: User, key: string, send: () => Promise<void>) => {
  const [, created] = await TelegramReminder.findOrCreate({
    where: { userId: user.id, key },
    defaults: { userId: user.id, key, sentAt: new Date() },
  });

  if (!created) {
    return;
  }

  try {
    await send();
  } catch (error) {
    // Not sent: let the next pass try again.
    await TelegramReminder.destroy({ where: { userId: user.id, key } });
    throw error;
  }
};

const remindUser = async (user: User, now: Date) => {
  const items = (
    await calendarService.items(user.id, user.locale, now, new Date(now.getTime() + AHEAD_MS))
  ).filter((item) => item.kind !== 'applied' && item.at > now);

  for (const item of items) {
    await once(user, `soon:${item.kind}:${item.id}:${item.at.toISOString()}`, () =>
      telegramService.send(
        user,
        [
          translate(user.locale, 'server.telegram.soon', {
            minutes: Math.max(1, Math.round((item.at.getTime() - now.getTime()) / MINUTE_MS)),
            title: item.title,
          }),
          `${item.vacancyTitle}${item.company ? ` · ${item.company}` : ''}`,
          ...(item.participants
            ? [translate(user.locale, 'server.telegram.who', { people: item.participants })]
            : []),
          link(item),
        ].join('\n'),
      ),
    );
  }

  if (kyivHour(now) !== DIGEST_HOUR) {
    return;
  }

  const day = kyivDay(now);
  const dayEnd = new Date(now.getTime() + 16 * 60 * MINUTE_MS);
  const today = (await calendarService.items(user.id, user.locale, now, dayEnd)).filter(
    (item) => item.kind !== 'applied' && kyivDay(item.at) === day,
  );

  if (today.length > 0) {
    await once(user, `digest:${day}`, () =>
      telegramService.send(
        user,
        [translate(user.locale, 'server.telegram.digest'), ...today.map(line)].join('\n'),
      ),
    );
  }
};

// One pass over everyone with a connected bot; one person's failure does not stop the others.
export const sendDueReminders = async (now = new Date()) => {
  const users = await User.findAll({
    where: { telegramChatId: { [Op.ne]: null }, telegramTokenEncrypted: { [Op.ne]: null } },
  });

  for (const user of users) {
    await remindUser(user, now).catch((error: unknown) => {
      logger.warn('Telegram reminder failed', { userId: user.id, error: serializeError(error) });
    });
  }
};

export const startReminders = () => {
  if (env.TELEGRAM_REMINDER_SECONDS === 0) {
    return undefined;
  }

  const tick = () => {
    sendDueReminders().catch((error: unknown) => {
      logger.error('Telegram reminders pass failed', { error: serializeError(error) });
    });
  };
  brandConnectedBots().catch((error: unknown) => {
    logger.warn('Telegram bot pictures pass failed', { error: serializeError(error) });
  });
  const timer = setInterval(tick, env.TELEGRAM_REMINDER_SECONDS * 1000);
  timer.unref();
  return () => {
    clearInterval(timer);
  };
};
