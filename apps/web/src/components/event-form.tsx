'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { api } from '@/lib/api';
import { fromLocalInput, toLocalInput } from '@/lib/format';
import { useLabels, USER_EVENT_TYPES } from '@/lib/labels';
import type { EventType } from '@/lib/types';
import type { EventFormProps } from './event-form.types';
import { Button, ErrorNote, Field, Input, Rating, Select, Sheet, Textarea } from './ui';

// Types whose new event starts with a ready title from «eventForm.defaultTitles».
const TITLED = ['interview', 'message', 'task', 'applied', 'offer', 'rejection'] as const;

// An interview (or any other step) planned or past; after it, how it went and what was asked.
export const EventForm = ({
  open,
  vacancyId,
  event,
  initialType = 'interview',
  onClose,
  onSaved,
}: EventFormProps) => {
  const t = useTranslations('eventForm');
  const { errorMessage, eventLabel } = useLabels();
  const defaultTitle = (of: EventType) => {
    const titled = TITLED.find((one) => one === of);
    return titled ? t(`defaultTitles.${titled}`) : '';
  };
  const [type, setType] = useState<EventType>(event?.type ?? initialType);
  const [title, setTitle] = useState(event?.title ?? defaultTitle(initialType));
  const [when, setWhen] = useState(toLocalInput(event?.occurredAt ?? new Date().toISOString()));
  const [duration, setDuration] = useState(event?.durationMinutes?.toString() ?? '');
  const [participants, setParticipants] = useState(event?.participants ?? '');
  const [rating, setRating] = useState<number | null>(event?.rating ?? null);
  const [feedback, setFeedback] = useState(event?.feedback ?? '');
  const [details, setDetails] = useState(event?.details ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const submit = async (formEvent: SubmitEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setBusy(true);
    setError(null);
    const body = {
      type,
      title: title.trim(),
      occurredAt: fromLocalInput(when) ?? new Date().toISOString(),
      durationMinutes: duration ? Number(duration) : null,
      participants: participants.trim() || null,
      rating,
      feedback: feedback.trim() || null,
      details: details.trim() || null,
    };

    try {
      await api(
        event ? `/vacancies/${vacancyId}/events/${event.id}` : `/vacancies/${vacancyId}/events`,
        {
          method: event ? 'PATCH' : 'POST',
          body,
        },
      );
      onSaved();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!event || !window.confirm(t('confirmDelete', { title: event.title }))) {
      return;
    }

    setBusy(true);
    setError(null);

    try {
      await api(`/vacancies/${vacancyId}/events/${event.id}`, { method: 'DELETE' });
      onSaved();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const formId = `event-${event?.id ?? 'new'}`;
  const isMeeting = type === 'interview';

  return (
    <Sheet
      open={open}
      title={event ? t('editTitle') : t('newTitle')}
      onClose={onClose}
      footer={
        <>
          {event && (
            <Button
              variant="danger"
              icon="trash"
              disabled={busy}
              onClick={() => void remove()}
              className="mr-auto"
            >
              {t('delete')}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" variant="primary" form={formId} busy={busy} icon="check">
            {t('save')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[13.5px] font-bold">{t('what')}</span>
          <Select
            label={t('type')}
            variant="field"
            value={type}
            options={USER_EVENT_TYPES.map((id) => ({ id, label: eventLabel(id) }))}
            onChange={(id) => {
              const next = id as EventType;

              if (!title.trim() || TITLED.some((one) => defaultTitle(one) === title)) {
                setTitle(defaultTitle(next));
              }

              setType(next);
            }}
          />
        </div>
        <Field label={t('title')}>
          {(id) => (
            <Input
              id={id}
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
              }}
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('when')} hint={t('whenHint')}>
            {(id) => (
              <Input
                id={id}
                type="datetime-local"
                required
                value={when}
                onChange={(e) => {
                  setWhen(e.target.value);
                }}
              />
            )}
          </Field>
          {isMeeting && (
            <Field label={t('duration')}>
              {(id) => (
                <Input
                  id={id}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={duration}
                  onChange={(e) => {
                    setDuration(e.target.value);
                  }}
                />
              )}
            </Field>
          )}
        </div>
        {isMeeting && (
          <Field label={t('with')}>
            {(id) => (
              <Input
                id={id}
                placeholder={t('withPlaceholder')}
                value={participants}
                onChange={(e) => {
                  setParticipants(e.target.value);
                }}
              />
            )}
          </Field>
        )}
        {isMeeting && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[13.5px] font-bold">{t('rating')}</span>
            <Rating
              value={rating}
              onChange={(value) => {
                setRating(rating === value ? null : value);
              }}
            />
          </div>
        )}
        {isMeeting && (
          <Field label={t('feedback')}>
            {(id) => (
              <Textarea
                id={id}
                value={feedback}
                onChange={(e) => {
                  setFeedback(e.target.value);
                }}
              />
            )}
          </Field>
        )}
        <Field label={t('details')}>
          {(id) => (
            <Textarea
              id={id}
              className="min-h-20"
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
              }}
            />
          )}
        </Field>
        {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      </form>
    </Sheet>
  );
};
