import { Op } from 'sequelize';
import { env } from '../../config/env.js';
import { translate } from '../../shared/i18n.js';
import { decrypt, encrypt, randomToken, sha256 } from '../../shared/security/secret-box.js';
import { User } from '../auth/user.model.js';
import { Company } from '../company/company.model.js';
import { Stage } from '../stage/stage.model.js';
import { VacancyEvent } from '../timeline/timeline.model.js';
import { Vacancy } from '../vacancy/vacancy.model.js';
import type { CalendarItem } from './calendar.types.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// What the feed carries: two months back (for context) and half a year ahead.
const FEED_PAST_DAYS = 60;
const FEED_FUTURE_DAYS = 180;
const DEFAULT_MINUTES: Record<string, number> = { interview: 60, next_step: 30 };

// The calendar of a job search: what the person planned or did on a vacancy (interviews, test
// tasks, messages), the day each application went out, and every next step with a date. Titles
// the app writes itself are in the person's language.
const items = async (
  userId: string,
  locale: string | null,
  from: Date,
  to: Date,
): Promise<CalendarItem[]> => {
  const [stages, vacancies, events] = await Promise.all([
    Stage.findAll({ where: { userId } }),
    Vacancy.findAll({ where: { userId }, include: [{ model: Company, as: 'company' }] }),
    VacancyEvent.findAll({
      where: { userId, occurredAt: { [Op.gte]: from, [Op.lt]: to } },
      order: [['occurredAt', 'ASC']],
    }),
  ]);
  const stageById = new Map(stages.map((stage) => [stage.id, stage]));
  const appliedStage = stages.find((stage) => stage.key === 'applied');
  const vacancyById = new Map(vacancies.map((vacancy) => [vacancy.id, vacancy]));
  const about = (vacancy: Vacancy) => ({
    vacancyId: vacancy.id,
    vacancyTitle: vacancy.title,
    company: vacancy.company?.name ?? '',
    stageId: vacancy.stageId,
  });

  const fromEvents = events.flatMap((event): CalendarItem[] => {
    const vacancy = vacancyById.get(event.vacancyId);

    if (!vacancy || event.type === 'created') {
      return [];
    }

    // Of the stage moves only the application itself is a date worth seeing.
    if (event.type === 'stage') {
      return event.stageId && event.stageId === appliedStage?.id
        ? [
            {
              id: event.id,
              kind: 'applied',
              type: 'applied',
              ...about(vacancy),
              title: translate(locale, 'server.calendar.applied'),
              at: event.occurredAt,
              durationMinutes: null,
              participants: null,
            },
          ]
        : [];
    }

    return [
      {
        id: event.id,
        kind: 'event',
        type: event.type,
        ...about(vacancy),
        title: event.title,
        at: event.occurredAt,
        durationMinutes: event.durationMinutes,
        participants: event.participants,
      },
    ];
  });

  // A next step booked as an event (an interview at the same minute) is shown once, as the event.
  const booked = new Set(
    fromEvents.map((item) => `${item.vacancyId}@${String(item.at.getTime())}`),
  );
  const fromNextSteps = vacancies.flatMap((vacancy): CalendarItem[] => {
    const stage = stageById.get(vacancy.stageId);

    if (
      !vacancy.nextStepAt ||
      booked.has(`${vacancy.id}@${String(vacancy.nextStepAt.getTime())}`) ||
      vacancy.nextStepAt < from ||
      vacancy.nextStepAt >= to ||
      stage?.kind === 'rejected' ||
      stage?.kind === 'archived'
    ) {
      return [];
    }

    return [
      {
        id: `next-${vacancy.id}`,
        kind: 'next_step',
        type: 'next_step',
        ...about(vacancy),
        title: vacancy.nextStep ?? translate(locale, 'server.calendar.nextStep'),
        at: vacancy.nextStepAt,
        durationMinutes: null,
        participants: null,
      },
    ];
  });

  return [...fromEvents, ...fromNextSteps].sort((a, b) => a.at.getTime() - b.at.getTime());
};

const feedUrl = (token: string) => `${env.APP_URL}/api/v1/calendar/feed/${token}.ics`;

// ICS text: lines folded at 75 octets, commas, semicolons and line breaks escaped (RFC 5545).
const escapeText = (value: string) =>
  value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

const fold = (line: string) => {
  const bytes = Buffer.from(line, 'utf8');

  if (bytes.length <= 75) {
    return line;
  }

  const parts: string[] = [];
  let current = '';

  for (const char of line) {
    if (Buffer.byteLength(current + char, 'utf8') > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = '';
    }

    current += char;
  }

  parts.push(current);
  return parts.join('\r\n ');
};

const icsDate = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

const EVENT_TYPES = new Set([
  'interview',
  'task',
  'message',
  'offer',
  'rejection',
  'applied',
  'next_step',
  'other',
]);

const toIcs = (calendarItems: CalendarItem[], locale: string | null, now: Date) => {
  const typeName = (type: string) =>
    translate(locale, `server.calendar.types.${EVENT_TYPES.has(type) ? type : 'other'}`);
  const stamp = icsDate(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jobtrove//Job search//UK',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Jobtrove',
    'X-WR-TIMEZONE:Europe/Kyiv',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ];

  for (const item of calendarItems) {
    const minutes =
      item.durationMinutes ??
      DEFAULT_MINUTES[item.kind === 'next_step' ? 'next_step' : item.type] ??
      30;
    const end = new Date(item.at.getTime() + minutes * 60_000);
    const summary =
      item.kind === 'next_step' || item.title === typeName(item.type)
        ? `${item.title} · ${item.company}`
        : `${typeName(item.type)}: ${item.title} · ${item.company}`;
    const description = [item.vacancyTitle, item.participants].filter(Boolean).join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:${item.id}@jobtrove`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsDate(item.at)}`,
      `DTEND:${icsDate(end)}`,
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(description)}`,
      `URL:${env.APP_URL}/vacancies/${item.vacancyId}`,
    );

    // A reminder an hour before anything still ahead.
    if (item.at > now) {
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeText(summary)}`,
        'TRIGGER:-PT1H',
        'END:VALARM',
      );
    }

    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
};

export const calendarService = {
  items,

  // The feed's link, made on first use; the same link every time after that.
  subscription: async (user: User) => {
    if (user.calendarTokenEncrypted) {
      return { url: feedUrl(decrypt(user.calendarTokenEncrypted)) };
    }

    return calendarService.rotate(user);
  },

  // A new link: the old one stops working at once (for a link that was shared by mistake).
  rotate: async (user: User) => {
    const token = randomToken(24);
    await User.update(
      { calendarTokenHash: sha256(token), calendarTokenEncrypted: encrypt(token) },
      { where: { id: user.id } },
    );
    return { url: feedUrl(token) };
  },

  feed: async (token: string, now = new Date()) => {
    const user = await User.findOne({
      where: { calendarTokenHash: sha256(token), isActive: true },
    });

    if (!user) {
      return null;
    }

    const calendarItems = await items(
      user.id,
      user.locale,
      new Date(now.getTime() - FEED_PAST_DAYS * DAY_MS),
      new Date(now.getTime() + FEED_FUTURE_DAYS * DAY_MS),
    );
    return toIcs(calendarItems, user.locale, now);
  },
};
