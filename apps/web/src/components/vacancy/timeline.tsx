'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { api } from '@/lib/api';
import { isSystemEvent } from '@/lib/events';
import { fromDayInput, toDayInput, todayInput, useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import { useSession } from '@/lib/session';
import type { EventType, VacancyEvent } from '@/lib/types';
import { Icon } from '../icon';
import { Button, Card, cx, ErrorNote, Field, Input, Sheet } from '../ui';
import type { IconName } from '../ui/ui.types';
import type { EventDateProps, TimelineProps } from './vacancy.types';

const EVENT_ICONS: Record<EventType, IconName> = {
  created: 'sparkle',
  stage: 'arrowRight',
  applied: 'send',
  interview: 'video',
  message: 'chat',
  task: 'file',
  offer: 'gift',
  rejection: 'rejected',
  other: 'note',
};

// Added and stage events keep their text; only the day they happened can be corrected, for an
// application sent long before it was added here.
export const EventDate = ({ vacancyId, event, onClose, onSaved }: EventDateProps) => {
  const [day, setDay] = useState(toDayInput(event.occurredAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('timeline');
  const { errorMessage, eventTitle } = useLabels();
  const { stages } = useSession();

  const submit = async (formEvent: SubmitEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setBusy(true);
    setError(null);

    try {
      await api(`/vacancies/${vacancyId}/events/${event.id}`, {
        method: 'PATCH',
        body: { occurredAt: fromDayInput(day, event.occurredAt) },
      });
      onSaved();
    } catch (caught) {
      setError(caught);
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      title={
        event.type === 'stage'
          ? t('whenStage', { stage: eventTitle(event, stages) })
          : t('whenAdded')
      }
      onClose={onClose}
      footer={
        <Button type="submit" form="event-date" variant="primary" busy={busy} icon="check">
          {t('save')}
        </Button>
      }
    >
      <form id="event-date" onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <Field label={t('date')}>
          {(id) => (
            <Input
              id={id}
              type="date"
              required
              max={todayInput()}
              value={day}
              onChange={(e) => {
                setDay(e.target.value);
              }}
            />
          )}
        </Field>
        <p className="text-[13.5px] text-muted-foreground">{t('dateHint')}</p>
        {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      </form>
    </Sheet>
  );
};

// What happened, newest first: a coloured tile per kind of event and its date, which can be
// corrected.
export const Timeline = ({ vacancy, onAdd, onEdit, limit }: TimelineProps) => {
  const [all, setAll] = useState(false);
  const [now] = useState(Date.now);
  const events = all || limit === undefined ? vacancy.events : vacancy.events.slice(0, limit);
  const hidden = vacancy.events.length - events.length;
  const t = useTranslations('timeline');
  const format = useFormat();
  const { eventLabel, eventTitle } = useLabels();
  const { stages } = useSession();

  const eventLine = (event: VacancyEvent) => {
    const future = Date.parse(event.occurredAt) > now;
    return [
      event.type === 'created'
        ? event.details
        : event.type === 'stage'
          ? null
          : future || event.type === 'interview'
            ? format.when(event.occurredAt)
            : eventLabel(event.type),
      event.participants,
      event.rating !== null ? t('rating', { rating: event.rating }) : null,
      event.type !== 'created' && !event.feedback ? event.details : null,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  return (
    <Card
      title={t('title')}
      action={
        <Button size="sm" variant="ghost" icon="plus" onClick={onAdd}>
          {t('event')}
        </Button>
      }
    >
      <ol className="flex flex-col gap-3.5">
        {events.map((event, index) => {
          const future = Date.parse(event.occurredAt) > now;
          return (
            <li key={event.id} className="relative grid grid-cols-[34px_1fr_auto] gap-3">
              {index < events.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute top-[34px] -bottom-3.5 left-4 w-0.5 bg-divider"
                />
              )}
              <span
                aria-hidden="true"
                className={cx(
                  `event-${event.type}`,
                  'company-tile flex size-[34px] items-center justify-center rounded-[11px]',
                  future && 'ring-2 ring-accent/40 ring-offset-2 ring-offset-surface',
                )}
              >
                <Icon name={EVENT_ICONS[event.type]} size={16} strokeWidth={2.2} />
              </span>
              <div className="flex min-w-0 flex-col gap-0.5 pt-px">
                <span className="text-[14px] leading-snug font-extrabold">
                  {eventTitle(event, stages)}
                </span>
                {eventLine(event) && (
                  <span className="text-[12.5px] leading-snug text-secondary-foreground">
                    {eventLine(event)}
                  </span>
                )}
                {event.feedback && (
                  <span className="line-clamp-2 text-[12.5px] leading-snug text-muted-foreground">
                    {event.feedback}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  onEdit(event);
                }}
                aria-label={isSystemEvent(event) ? t('editDate') : t('editEvent')}
                className="inline-flex h-7 items-center gap-1 self-start rounded-lg bg-chip px-2 text-[12px] font-bold whitespace-nowrap text-secondary-foreground hover:bg-track"
              >
                {format.shortDay(event.occurredAt)}
                <Icon name="edit" size={11} className="text-muted-foreground" />
              </button>
            </li>
          );
        })}
      </ol>
      {hidden > 0 && (
        <Button
          size="sm"
          variant="ghost"
          iconEnd="chevronDown"
          className="self-start"
          onClick={() => {
            setAll(true);
          }}
        >
          {t('more', { count: hidden })}
        </Button>
      )}
    </Card>
  );
};
