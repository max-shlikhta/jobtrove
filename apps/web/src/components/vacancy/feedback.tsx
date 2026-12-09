'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { stageIdAt } from '@/lib/events';
import { useFormat } from '@/lib/format';
import { Button, Card, EmptyState, Rating, StagePill } from '../ui';
import type { FeedbackProps } from './vacancy.types';

// What each interview was like: its stage, the rating out of five and the notes on it.
export const Feedback = ({ vacancy, stages, onAdd, onEdit }: FeedbackProps) => {
  const [now] = useState(Date.now);
  const t = useTranslations('feedback');
  const format = useFormat();
  const interviews = vacancy.events.filter(
    (event) =>
      event.type === 'interview' &&
      (event.rating !== null || Boolean(event.feedback) || Date.parse(event.occurredAt) <= now),
  );

  return (
    <Card
      title={t('title')}
      action={
        <Button size="sm" icon="plus" onClick={onAdd}>
          {t('add')}
        </Button>
      }
    >
      {interviews.length === 0 ? (
        <EmptyState icon="chat" title={t('emptyTitle')} compact>
          {t('emptyText')}
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {interviews.map((event) => {
            const stage = stages.find(
              (item) => item.id === (event.stageId ?? stageIdAt(vacancy.events, event.occurredAt)),
            );
            return (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => {
                    onEdit(event);
                  }}
                  className="flex w-full flex-col gap-2 rounded-2xl border border-border bg-sunken p-3.5 text-left hover:border-border-strong"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    {stage && <StagePill stage={stage} size="sm" />}
                    <span className="text-[12.5px] font-semibold text-muted-foreground">
                      {[format.day(event.occurredAt), event.participants]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <span className="flex-1" />
                    {event.rating !== null && <Rating value={event.rating} size={14} />}
                  </span>
                  <span className="text-[13.5px] font-bold">{event.title}</span>
                  {event.feedback ? (
                    <span className="text-[13.5px] leading-relaxed whitespace-pre-line text-secondary-foreground">
                      {event.feedback}
                    </span>
                  ) : (
                    <span className="text-[13px] font-semibold text-accent-text">
                      {t('addImpression')}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
};
