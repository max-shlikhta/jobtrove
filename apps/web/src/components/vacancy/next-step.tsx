'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { api } from '@/lib/api';
import { initials, isSystemEvent } from '@/lib/events';
import { fromLocalInput, toLocalInput, useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import type { Vacancy, VacancyEvent } from '@/lib/types';
import { Icon } from '../icon';
import { Button, ErrorNote, Field, Input, Sheet } from '../ui';
import type { NextStepEditorProps, NextStepProps } from './vacancy.types';

const MINUTE = 60_000;

// The event the next step stands for (an interview booked at the same minute), for its length,
// place and people.
const stepEvent = (vacancy: Vacancy): VacancyEvent | undefined =>
  vacancy.nextStepAt === null
    ? undefined
    : vacancy.events.find(
        (event) =>
          !isSystemEvent(event) &&
          Math.abs(Date.parse(event.occurredAt) - Date.parse(vacancy.nextStepAt ?? '')) < MINUTE,
      );

const stepLine = (
  vacancy: Vacancy,
  event: VacancyEvent | undefined,
  format: ReturnType<typeof useFormat>,
) => {
  if (!vacancy.nextStepAt) {
    return null;
  }

  const start = format.when(vacancy.nextStepAt);
  const end =
    event?.durationMinutes &&
    format.time(new Date(Date.parse(vacancy.nextStepAt) + event.durationMinutes * MINUTE));
  return [
    `${start.replace(/^./, (letter) => letter.toUpperCase())}${end ? `–${end}` : ''}`,
    event?.participants,
  ]
    .filter(Boolean)
    .join(' · ');
};

export const NextStepEditor = ({ vacancy, open, mode, onClose, onSaved }: NextStepEditorProps) => {
  const [what, setWhat] = useState(vacancy.nextStep ?? '');
  const [when, setWhen] = useState(toLocalInput(vacancy.nextStepAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('nextStep');
  const { errorMessage } = useLabels();

  const submit = async (formEvent: SubmitEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setBusy(true);
    setError(null);
    const nextStepAt = fromLocalInput(when);
    const booked = stepEvent(vacancy);

    try {
      // A moved interview moves with its step, so the calendar shows one time.
      if (mode === 'reschedule' && booked && nextStepAt) {
        await api(`/vacancies/${vacancy.id}/events/${booked.id}`, {
          method: 'PATCH',
          body: { occurredAt: nextStepAt },
        });
      }

      onSaved(
        await api<Vacancy>(`/vacancies/${vacancy.id}`, {
          method: 'PATCH',
          body:
            mode === 'reschedule' ? { nextStepAt } : { nextStep: what.trim() || null, nextStepAt },
        }),
      );
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      title={mode === 'reschedule' ? t('reschedule') : t('title')}
      onClose={onClose}
      footer={
        <Button type="submit" form="next-step" variant="primary" busy={busy} icon="check">
          {t('save')}
        </Button>
      }
    >
      <form id="next-step" onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {mode === 'edit' && (
          <Field label={t('what')}>
            {(id) => (
              <Input
                id={id}
                value={what}
                onChange={(e) => {
                  setWhat(e.target.value);
                }}
                placeholder={t('whatPlaceholder')}
              />
            )}
          </Field>
        )}
        <Field label={t('when')}>
          {(id) => (
            <Input
              id={id}
              type="datetime-local"
              required={mode === 'reschedule'}
              value={when}
              onChange={(e) => {
                setWhen(e.target.value);
              }}
            />
          )}
        </Field>
        {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      </form>
    </Sheet>
  );
};

// Clears the step; the card then offers the next stage. Returns whether it was saved.
export const useStepDone = (
  vacancy: Vacancy,
  onSaved: (vacancy: Vacancy) => void,
  onDone: () => void,
) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const done = async () => {
    setBusy(true);
    setError(null);

    try {
      onSaved(
        await api<Vacancy>(`/vacancies/${vacancy.id}`, {
          method: 'PATCH',
          body: { nextStep: null, nextStepAt: null },
        }),
      );
      onDone();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return { done, busy, error };
};

// The dark card with what comes next: its time, a countdown and the people, with «Крок виконано».
export const NextStep = ({
  vacancy,
  onSaved,
  suggestedStage,
  onDone,
  onMove,
  onDismiss,
  compact = false,
}: NextStepProps) => {
  const [editor, setEditor] = useState<'edit' | 'reschedule' | null>(null);
  const { done, busy, error } = useStepDone(vacancy, onSaved, onDone);
  const t = useTranslations('nextStep');
  const format = useFormat();
  const { errorMessage } = useLabels();
  const has = Boolean(vacancy.nextStep ?? vacancy.nextStepAt);
  const booked = stepEvent(vacancy);
  const countdown = vacancy.nextStepAt ? format.countdown(vacancy.nextStepAt) : null;
  const [now] = useState(Date.now);
  const overdue = vacancy.nextStepAt !== null && Date.parse(vacancy.nextStepAt) < now;
  const people = vacancy.contacts.filter((contact) =>
    booked?.participants
      ?.toLowerCase()
      .includes(contact.name.split(/\s+/)[0]?.toLowerCase() ?? '\u0000'),
  );

  return (
    <section className="ink-card relative flex flex-col gap-2.5 overflow-hidden rounded-[22px] p-5 lg:p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11.5px] font-extrabold tracking-[0.08em] text-ink-soft uppercase">
          {t('title')}
        </span>
        {countdown && !suggestedStage && (
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-gold/15 px-2.5 text-[12px] font-extrabold text-gold-light ring-1 ring-gold/30">
            <Icon name="clock" size={13} />
            {countdown}
          </span>
        )}
        {overdue && !suggestedStage && (
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-danger/20 px-2.5 text-[12px] font-extrabold text-[#ffb4ae]">
            <Icon name="alert" size={13} />
            {t('overdue')}
          </span>
        )}
      </div>

      {suggestedStage && !has ? (
        <>
          <span className="text-[22px] leading-tight font-extrabold tracking-[-0.02em]">
            {t('done')}
          </span>
          <span className="text-[14px] text-ink-line">
            {t('suggest', { stage: suggestedStage.name })}
          </span>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              variant="ink"
              iconEnd="arrowRight"
              onClick={() => {
                onMove(suggestedStage);
              }}
            >
              {t('moveTo', { stage: suggestedStage.name })}
            </Button>
            <Button variant="ink-ghost" onClick={onDismiss}>
              {t('keep')}
            </Button>
          </div>
        </>
      ) : has ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[22px] leading-tight font-extrabold tracking-[-0.02em]">
                {vacancy.nextStep ?? t('untitled')}
              </span>
              {vacancy.nextStepAt && (
                <span className="text-[14px] text-ink-line">
                  {stepLine(vacancy, booked, format)}
                </span>
              )}
            </div>
            {people.length > 0 && (
              <span className="flex shrink-0 -space-x-2">
                {people.slice(0, 3).map((contact, index) => (
                  <span
                    key={contact.id}
                    title={contact.name}
                    className={`company-tile tile-${String((index * 5 + 6) % 12)} flex size-9 items-center justify-center rounded-full text-[12px] font-extrabold ring-2 ring-[#1d1e55]`}
                  >
                    {initials(contact.name)}
                  </span>
                ))}
              </span>
            )}
          </div>
          {!compact && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="ink" icon="check" busy={busy} onClick={() => void done()}>
                {t('done')}
              </Button>
              {vacancy.nextStepAt && (
                <Button
                  variant="ink-ghost"
                  icon="calendar"
                  onClick={() => {
                    setEditor('reschedule');
                  }}
                >
                  {t('move')}
                </Button>
              )}
              <Button
                variant="ink-ghost"
                icon="edit"
                onClick={() => {
                  setEditor('edit');
                }}
              >
                {t('change')}
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          <span className="text-[14px] text-ink-line">{t('emptyText')}</span>
          <Button
            variant="ink"
            icon="plus"
            className="mt-1 self-start"
            onClick={() => {
              setEditor('edit');
            }}
          >
            {t('add')}
          </Button>
        </>
      )}
      {compact && has && !suggestedStage && (
        <button
          type="button"
          onClick={() => {
            setEditor('edit');
          }}
          className="absolute inset-0"
          aria-label={t('edit')}
        />
      )}
      {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {editor && (
        <NextStepEditor
          open
          vacancy={vacancy}
          mode={editor}
          onClose={() => {
            setEditor(null);
          }}
          onSaved={(saved) => {
            setEditor(null);
            onSaved(saved);
          }}
        />
      )}
    </section>
  );
};

// The phone's bar at the bottom of a vacancy, in place of the tab bar.
export const StepBar = ({
  vacancy,
  onSaved,
  onDone,
}: Pick<NextStepProps, 'vacancy' | 'onSaved' | 'onDone'>) => {
  const [editor, setEditor] = useState<'edit' | 'reschedule' | null>(null);
  const { done, busy } = useStepDone(vacancy, onSaved, onDone);
  const t = useTranslations('nextStep');
  const has = Boolean(vacancy.nextStep ?? vacancy.nextStepAt);

  return (
    <div className="frosted fixed inset-x-3 bottom-[max(14px,env(safe-area-inset-bottom))] z-30 flex gap-2 rounded-[22px] p-2 lg:hidden">
      {has ? (
        <>
          <Button
            icon="calendar"
            className="flex-1"
            onClick={() => {
              setEditor(vacancy.nextStepAt ? 'reschedule' : 'edit');
            }}
          >
            {t('move')}
          </Button>
          <Button
            variant="primary"
            icon="check"
            busy={busy}
            className="flex-[1.4]"
            onClick={() => void done()}
          >
            {t('done')}
          </Button>
        </>
      ) : (
        <Button
          variant="primary"
          icon="plus"
          className="flex-1"
          onClick={() => {
            setEditor('edit');
          }}
        >
          {t('addNext')}
        </Button>
      )}
      {editor && (
        <NextStepEditor
          open
          vacancy={vacancy}
          mode={editor}
          onClose={() => {
            setEditor(null);
          }}
          onSaved={(saved) => {
            setEditor(null);
            onSaved(saved);
          }}
        />
      )}
    </div>
  );
};
