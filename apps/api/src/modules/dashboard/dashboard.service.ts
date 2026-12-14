import { Company } from '../company/company.model.js';
import { stageService } from '../stage/stage.service.js';
import { VacancyEvent } from '../timeline/timeline.model.js';
import { Vacancy } from '../vacancy/vacancy.model.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// Weeks start on Monday in Kyiv: the only time zone so far. Per-user zones come with other users.
const TIME_ZONE = 'Europe/Kyiv';
const FUNNEL_DAYS = 30;
const SILENT_DAYS = 7;
const UNAPPLIED_DAYS = 3;
const UPCOMING_DAYS = 14;
const HISTORY_WEEKS = 8;
const WEEK_MS = 7 * DAY_MS;

const kyivOffsetMs = (at: Date) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(at);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
    part('second'),
  );
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
};

export const weekStart = (now: Date) => {
  const offset = kyivOffsetMs(now);
  const local = new Date(now.getTime() + offset);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  const localMidnight = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() - daysSinceMonday,
  );
  return new Date(localMidnight - kyivOffsetMs(new Date(localMidnight)));
};

const daysBetween = (from: Date, to: Date) => (to.getTime() - from.getTime()) / DAY_MS;

export const dashboardService = {
  get: async (userId: string, weeklyGoal: number, now = new Date()) => {
    const [stages, vacancies, events] = await Promise.all([
      stageService.list(userId),
      Vacancy.findAll({ where: { userId }, include: [{ model: Company, as: 'company' }] }),
      VacancyEvent.findAll({
        where: { userId },
        order: [
          ['occurredAt', 'ASC'],
          ['createdAt', 'ASC'],
        ],
      }),
    ]);

    const stageById = new Map(stages.map((stage) => [stage.id, stage]));
    const progressStages = stages.filter(
      (stage) => stage.kind === 'open' || stage.kind === 'offer',
    );
    const appliedStage = stages.find((stage) => stage.key === 'applied');
    const firstStage = stages[0];
    const eventsByVacancy = new Map<string, VacancyEvent[]>();

    for (const event of events) {
      eventsByVacancy.set(event.vacancyId, [
        ...(eventsByVacancy.get(event.vacancyId) ?? []),
        event,
      ]);
    }

    const progressPosition = (stageId: string | null) => {
      const stage = stageId ? stageById.get(stageId) : undefined;
      return stage && (stage.kind === 'open' || stage.kind === 'offer') ? stage.position : -1;
    };

    // The moves that still stand. A move back (screening, then applied again two seconds later)
    // undoes the moves to the stages it went back past, and a return to a stage already reached is
    // not a new step. Closing (rejected, archived) undoes nothing; reopening undoes the closing.
    // "Added" always opens the history, even when it is dated after a move: a vacancy added
    // today with the application dated three days ago (an agent's move_vacancy, a corrected
    // date) did not go back to the first stage on being added.
    const keptMoves = (moves: VacancyEvent[]) =>
      [
        ...moves.filter((move) => move.type === 'created'),
        ...moves.filter((move) => move.type !== 'created'),
      ].reduce<VacancyEvent[]>((kept, move) => {
        const position = progressPosition(move.stageId);

        if (position === -1) {
          return [...kept.filter((earlier) => earlier.stageId !== move.stageId), move];
        }

        const stay = kept.filter((earlier) => {
          const earlierPosition = progressPosition(earlier.stageId);
          return earlierPosition !== -1 && earlierPosition < position;
        });
        const again = kept.find((earlier) => earlier.stageId === move.stageId);
        return [...stay, again ?? move];
      }, []);

    const keptByVacancy = new Map(
      [...eventsByVacancy.entries()].map(([vacancyId, list]) => [
        vacancyId,
        new Set(
          keptMoves(list.filter((event) => event.type === 'created' || event.type === 'stage')),
        ),
      ]),
    );

    // How far a vacancy got by a moment: the furthest stage among the moves that still stood then
    // (its stage now when there is no history).
    const reachedBy = (vacancy: Vacancy, at: Date | null) => {
      const moves = (eventsByVacancy.get(vacancy.id) ?? []).filter(
        (event) =>
          (event.type === 'created' || event.type === 'stage') &&
          (at === null || event.occurredAt <= at),
      );

      if (moves.length === 0) {
        return at === null || vacancy.stageChangedAt <= at ? progressPosition(vacancy.stageId) : -1;
      }

      return Math.max(...keptMoves(moves).map((move) => progressPosition(move.stageId)), -1);
    };

    const reached = (vacancy: Vacancy) => reachedBy(vacancy, null);

    // The first thing that happened after applying (a reply, a move, a call); a move that was
    // undone is not an answer.
    const firstReply = (vacancy: Vacancy, appliedAt: Date, until: Date | null) =>
      (eventsByVacancy.get(vacancy.id) ?? []).find(
        (event) =>
          event.occurredAt > appliedAt &&
          (until === null || event.occurredAt <= until) &&
          event.type !== 'applied' &&
          event.type !== 'created' &&
          (event.type !== 'stage' || keptByVacancy.get(vacancy.id)?.has(event) === true),
      );

    const open = vacancies.filter((vacancy) => stageById.get(vacancy.stageId)?.kind === 'open');
    const inProcess = open.filter((vacancy) => vacancy.stageId !== firstStage?.id);
    const since = new Date(now.getTime() - FUNNEL_DAYS * DAY_MS);
    const recentApplied = vacancies.filter(
      (vacancy) => vacancy.appliedAt && vacancy.appliedAt >= since,
    );
    const appliedPosition = appliedStage?.position ?? 1;
    const interviewed = recentApplied.filter((vacancy) => reached(vacancy) > appliedPosition);

    // Days from applying to the first thing that happened after it (a reply, a move, a call).
    const responseDays = vacancies.flatMap((vacancy) => {
      const { appliedAt } = vacancy;

      if (!appliedAt) {
        return [];
      }

      const reply = firstReply(vacancy, appliedAt, now);
      return reply ? [daysBetween(appliedAt, reply.occurredAt)] : [];
    });

    const summary = (vacancy: Vacancy) => ({
      vacancyId: vacancy.id,
      title: vacancy.title,
      company: vacancy.company?.name ?? '',
      stageId: vacancy.stageId,
    });

    const attention = [
      ...open
        .filter((vacancy) => vacancy.nextStepAt && vacancy.nextStepAt < now)
        .map((vacancy) => ({
          ...summary(vacancy),
          reason: 'overdue' as const,
          at: vacancy.nextStepAt,
        })),
      ...open
        .filter(
          (vacancy) =>
            vacancy.stageId === appliedStage?.id &&
            daysBetween(vacancy.stageChangedAt, now) >= SILENT_DAYS,
        )
        .map((vacancy) => ({
          ...summary(vacancy),
          reason: 'silent' as const,
          at: vacancy.stageChangedAt,
        })),
      ...open
        .filter(
          (vacancy) =>
            vacancy.stageId === firstStage?.id &&
            daysBetween(vacancy.savedAt, now) >= UNAPPLIED_DAYS,
        )
        .map((vacancy) => ({
          ...summary(vacancy),
          reason: 'not_applied' as const,
          at: vacancy.savedAt,
        })),
    ].slice(0, 8);

    const horizon = new Date(now.getTime() + UPCOMING_DAYS * DAY_MS);
    const vacancyById = new Map(vacancies.map((vacancy) => [vacancy.id, vacancy]));
    const upcomingEvents = events.filter(
      (event) => event.occurredAt >= now && event.occurredAt <= horizon,
    );
    // A next step booked as an event (an interview at the same minute) is listed once.
    const booked = new Set(
      upcomingEvents.map((event) => `${event.vacancyId}@${String(event.occurredAt.getTime())}`),
    );
    const upcoming = [
      ...upcomingEvents.flatMap((event) => {
        const vacancy = vacancyById.get(event.vacancyId);
        return vacancy
          ? [{ ...summary(vacancy), what: event.title, type: event.type, at: event.occurredAt }]
          : [];
      }),
      ...open
        .filter(
          (vacancy) =>
            vacancy.nextStepAt &&
            vacancy.nextStepAt >= now &&
            vacancy.nextStepAt <= horizon &&
            !booked.has(`${vacancy.id}@${String(vacancy.nextStepAt.getTime())}`),
        )
        .map((vacancy) => ({
          ...summary(vacancy),
          what: vacancy.nextStep ?? '',
          type: 'next_step',
          at: vacancy.nextStepAt,
        })),
    ]
      .sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0))
      .slice(0, 8);

    const start = weekStart(now);
    const appliedThisWeek = vacancies.filter(
      (vacancy) => vacancy.appliedAt && vacancy.appliedAt >= start,
    ).length;
    const perDay = Array.from({ length: 7 }, (_, day) => {
      const from = new Date(start.getTime() + day * DAY_MS);
      const to = new Date(from.getTime() + DAY_MS);
      return vacancies.filter((v) => v.appliedAt && v.appliedAt >= from && v.appliedAt < to).length;
    });

    const appliedPositionAt = appliedStage?.position ?? 1;

    // In process at a moment: applied by then and not yet closed, offered or archived by then.
    const activeAt = (at: Date) =>
      vacancies.filter((vacancy) => {
        if (!vacancy.appliedAt || vacancy.appliedAt > at) {
          return false;
        }

        const kind = stageById.get(vacancy.stageId)?.kind;
        return kind === 'open' || vacancy.stageChangedAt > at;
      }).length;

    // Share of applications sent in the 30 days before a moment that reached an interview by then.
    const rateAt = (at: Date) => {
      const from = new Date(at.getTime() - FUNNEL_DAYS * DAY_MS);
      const sent = vacancies.filter(
        (vacancy) => vacancy.appliedAt && vacancy.appliedAt >= from && vacancy.appliedAt <= at,
      );
      return sent.length > 0
        ? sent.filter((vacancy) => reachedBy(vacancy, at) > appliedPositionAt).length / sent.length
        : null;
    };

    // Average days to the first answer for answers that came in the 30 days before a moment.
    const responseAt = (at: Date) => {
      const from = new Date(at.getTime() - FUNNEL_DAYS * DAY_MS);
      const values = vacancies.flatMap((vacancy) => {
        const { appliedAt } = vacancy;

        if (!appliedAt) {
          return [];
        }

        const reply = firstReply(vacancy, appliedAt, null);
        return reply && reply.occurredAt >= from && reply.occurredAt <= at
          ? [daysBetween(appliedAt, reply.occurredAt)]
          : [];
      });
      return values.length > 0 ? values.reduce((sum, days) => sum + days, 0) / values.length : null;
    };

    const delta = (now: number | null, before: number | null) =>
      now === null || before === null ? null : now - before;

    // The last weeks, oldest first, the current one last (so far).
    const weeks = Array.from({ length: HISTORY_WEEKS }, (_, index) => {
      const from = new Date(start.getTime() - (HISTORY_WEEKS - 1 - index) * WEEK_MS);
      const to = new Date(from.getTime() + WEEK_MS);
      const end = to < now ? to : now;
      return {
        start: from,
        applied: vacancies.filter(
          (vacancy) => vacancy.appliedAt && vacancy.appliedAt >= from && vacancy.appliedAt < to,
        ).length,
        interviews: events.filter(
          (event) =>
            event.type === 'interview' &&
            event.occurredAt >= from &&
            event.occurredAt < to &&
            event.occurredAt <= now,
        ).length,
        active: activeAt(end),
        interviewRate: rateAt(end),
        responseDays: responseAt(end),
      };
    });

    // Weeks in a row the goal was reached: finished weeks back from the last one, plus this week
    // once it is reached.
    let streak = 0;

    for (let index = weeks.length - 2; index >= 0; index -= 1) {
      if ((weeks[index]?.applied ?? 0) < weeklyGoal) {
        break;
      }

      streak += 1;
    }

    if (appliedThisWeek >= weeklyGoal) {
      streak += 1;
    }

    const funnelSince = (since: Date | null) => {
      const sent = vacancies.filter(
        (vacancy) => vacancy.appliedAt && (since === null || vacancy.appliedAt >= since),
      );
      return progressStages
        .filter((stage) => stage.position >= appliedPosition)
        .map((stage) => ({
          stageId: stage.id,
          count: sent.filter((vacancy) => reached(vacancy) >= stage.position).length,
        }));
    };

    // Where answers come from: applications per job board, how many reached an interview or an
    // offer, and how many days the first answer took.
    const bySource = new Map<
      string,
      { applied: number; interviews: number; offers: number; replyDays: number[] }
    >();

    for (const vacancy of vacancies) {
      const { appliedAt } = vacancy;

      if (!appliedAt) {
        continue;
      }

      // '' for no source: the app names it in the person's language.
      const key = vacancy.source ?? '';
      const row = bySource.get(key) ?? { applied: 0, interviews: 0, offers: 0, replyDays: [] };
      const reply = firstReply(vacancy, appliedAt, now);
      row.applied += 1;
      row.interviews += reached(vacancy) > appliedPosition ? 1 : 0;
      row.offers += stageById.get(vacancy.stageId)?.kind === 'offer' ? 1 : 0;

      if (reply) {
        row.replyDays.push(daysBetween(appliedAt, reply.occurredAt));
      }

      bySource.set(key, row);
    }

    const weekEnd = new Date(start.getTime() + WEEK_MS);
    const thisWeekEvents =
      events.filter(
        (event) =>
          event.occurredAt >= now &&
          event.occurredAt < weekEnd &&
          event.type !== 'created' &&
          event.type !== 'stage',
      ).length +
      open.filter(
        (vacancy) =>
          vacancy.nextStepAt &&
          vacancy.nextStepAt >= now &&
          vacancy.nextStepAt < weekEnd &&
          !booked.has(`${vacancy.id}@${String(vacancy.nextStepAt.getTime())}`),
      ).length;
    const monthAgo = new Date(now.getTime() - FUNNEL_DAYS * DAY_MS);

    return {
      weeks,
      streak,
      activeDelta: activeAt(now) - activeAt(new Date(now.getTime() - WEEK_MS)),
      interviewRateDelta: delta(rateAt(now), rateAt(monthAgo)),
      responseDaysDelta: delta(responseAt(now), responseAt(monthAgo)),
      funnels: {
        week: funnelSince(new Date(now.getTime() - WEEK_MS)),
        month: funnelSince(since),
        all: funnelSince(null),
      },
      sources: [...bySource.entries()]
        .map(([source, { replyDays, ...row }]) => ({
          source,
          ...row,
          responseDays:
            replyDays.length > 0
              ? replyDays.reduce((sum, days) => sum + days, 0) / replyDays.length
              : null,
        }))
        .sort((a, b) => b.applied - a.applied || b.interviews - a.interviews),
      eventsThisWeek: thisWeekEvents,
      stageCounts: stages.map((stage) => ({
        stageId: stage.id,
        count: vacancies.filter((vacancy) => vacancy.stageId === stage.id).length,
      })),
      active: inProcess.length,
      interviewing: inProcess.filter(
        (vacancy) => (stageById.get(vacancy.stageId)?.position ?? 0) > appliedPosition,
      ).length,
      week: { start, applied: appliedThisWeek, goal: weeklyGoal, perDay },
      interviewRate: recentApplied.length > 0 ? interviewed.length / recentApplied.length : null,
      averageResponseDays:
        responseDays.length > 0
          ? responseDays.reduce((sum, days) => sum + days, 0) / responseDays.length
          : null,
      funnel: progressStages
        .filter((stage) => stage.position >= appliedPosition)
        .map((stage) => ({
          stageId: stage.id,
          count: recentApplied.filter((vacancy) => reached(vacancy) >= stage.position).length,
        })),
      offers: vacancies.filter((vacancy) => stageById.get(vacancy.stageId)?.kind === 'offer')
        .length,
      rejections: vacancies.filter((vacancy) => stageById.get(vacancy.stageId)?.kind === 'rejected')
        .length,
      attention,
      upcoming,
      totalVacancies: vacancies.length,
      lastActivityAt: vacancies.reduce<Date | null>(
        (latest, vacancy) => (latest && latest > vacancy.updatedAt ? latest : vacancy.updatedAt),
        null,
      ),
    };
  },
};
