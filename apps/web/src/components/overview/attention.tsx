'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { daysSince, useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import { useSession } from '@/lib/session';
import type { Stage } from '@/lib/types';
import { Icon } from '../icon';
import { Button, Card, CompanyTile, ErrorNote } from '../ui';
import { useShell } from '../shell/shell-context';
import type { Attention, AttentionKind, AttentionProps } from './overview.types';

const move = (item: Attention, stage: Stage | undefined) =>
  stage
    ? api(`/vacancies/${item.vacancyId}/stage`, { method: 'POST', body: { stageId: stage.id } })
    : Promise.reject(new Error('Stage not found'));

// Tomorrow at ten in the person's own clock.
const tomorrowMorning = () => {
  const at = new Date();
  at.setDate(at.getDate() + 1);
  at.setHours(10, 0, 0, 0);
  return at.toISOString();
};

// What waits for you, each with the one or two things that settle it right here.
export const AttentionList = ({ data, onChanged }: AttentionProps) => {
  const { stages } = useSession();
  const { refresh } = useShell();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('attentionList');
  const format = useFormat();
  const { errorMessage } = useLabels();
  const applied = stages.find((stage) => stage.key === 'applied');
  const rejected = stages.find((stage) => stage.kind === 'rejected');

  const byReason: Record<Attention['reason'], AttentionKind> = {
    overdue: {
      tone: 'test',
      title: (item) => t('overdue', { name: item.company || item.title }),
      line: (item) => [item.title, item.at && format.when(item.at)].filter(Boolean).join(' · '),
      actions: [
        {
          label: t('done'),
          icon: 'check',
          run: (item) =>
            api(`/vacancies/${item.vacancyId}`, {
              method: 'PATCH',
              body: { nextStep: null, nextStepAt: null },
            }),
        },
      ],
    },
    silent: {
      tone: 'final',
      title: (item) =>
        item.at
          ? t('silentFor', {
              name: item.company || item.title,
              days: format.days(daysSince(item.at)),
            })
          : t('silent', { name: item.company || item.title }),
      line: (item) => (item.at ? t('appliedOn', { day: format.day(item.at) }) : item.title),
      actions: [
        {
          label: t('remindTomorrow'),
          icon: 'bell',
          run: (item) =>
            api(`/vacancies/${item.vacancyId}`, {
              method: 'PATCH',
              body: { nextStep: t('followUp'), nextStepAt: tomorrowMorning() },
            }),
        },
        { label: t('rejected'), icon: 'rejected', run: (item) => move(item, rejected) },
      ],
    },
    not_applied: {
      tone: 'applied',
      title: (item) => t('notApplied', { name: item.company || item.title }),
      line: (item) => (item.at ? t('savedAgo', { ago: format.ago(item.at) }) : item.title),
      actions: [
        {
          label: t('applicationSent'),
          icon: 'send',
          run: (item) => move(item, applied),
        },
      ],
    },
  };

  const act = async (key: string, run: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);

    try {
      await run();
      onChanged();
      refresh();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card
      title={t('title')}
      subtitle={
        data.attention.length > 0 ? t('count', { count: data.attention.length }) : undefined
      }
    >
      {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {data.attention.length === 0 ? (
        <p className="flex items-center gap-2 text-[13.5px] text-muted-foreground">
          <Icon name="check" size={16} className="text-success" />
          {t('empty')}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.attention.map((item) => {
            const kind = byReason[item.reason];
            const key = `${item.vacancyId}-${item.reason}`;

            return (
              <li
                key={key}
                data-stage={kind.tone}
                className="flex flex-col gap-2 rounded-[14px] border border-transparent bg-stage-soft p-2.5 transition-[border-color] hover:border-border-strong"
              >
                <Link href={`/vacancies/${item.vacancyId}`} className="flex items-center gap-3">
                  <CompanyTile name={item.company || item.title} size="sm" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="line-clamp-2 text-[13.5px] font-extrabold wrap-anywhere">
                      {kind.title(item)}
                    </span>
                    <span className="truncate text-[12px] text-secondary-foreground">
                      {kind.line(item)}
                    </span>
                  </span>
                  <span className="btn-secondary flex size-8 shrink-0 items-center justify-center rounded-[10px] text-icon">
                    <Icon name="arrowRight" size={15} />
                  </span>
                </Link>
                <div className="flex flex-wrap gap-1.5 pl-[46px]">
                  {kind.actions.map((action) => (
                    <Button
                      key={action.label}
                      size="sm"
                      variant="secondary"
                      icon={action.icon}
                      busy={busy === `${key}-${action.label}`}
                      disabled={busy !== null}
                      onClick={() => void act(`${key}-${action.label}`, () => action.run(item))}
                      className="h-8! px-2.5! text-[12.5px]!"
                    >
                      {action.label}
                    </Button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
};
