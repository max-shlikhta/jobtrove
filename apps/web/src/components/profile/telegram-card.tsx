'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, type SubmitEvent, useState } from 'react';
import { api } from '@/lib/api';
import { useLabels } from '@/lib/labels';
import { useResource } from '@/lib/use-resource';
import { Icon } from '../icon';
import { Button, Card, ErrorNote, Field, Input, Skeleton } from '../ui';
import type { TelegramStatus } from './profile.types';

// Reminders through the person's own Telegram bot: its token, then /start in it, then «Перевірити».
export const TelegramCard = () => {
  const { data, replace } = useResource<TelegramStatus>('/telegram');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [tested, setTested] = useState(false);
  const t = useTranslations('telegramCard');
  const { errorMessage, fieldError } = useLabels();
  const link = (href: string) => (chunks: ReactNode) => (
    <a href={href} target="_blank" rel="noreferrer" className="font-bold text-accent-text">
      {chunks}
    </a>
  );

  const run = async (name: string, task: () => Promise<TelegramStatus | undefined>) => {
    setBusy(name);
    setError(null);
    setTested(false);

    try {
      const next = await task();

      if (next) {
        replace(next);
      }
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(null);
    }
  };

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run('save', async () => {
      const next = await api<TelegramStatus>('/telegram', {
        method: 'POST',
        body: { token: token.trim() },
      });
      setToken('');
      return next;
    });
  };

  const remove = () => {
    if (window.confirm(t('confirmRemove'))) {
      void run('remove', () => api<TelegramStatus>('/telegram', { method: 'DELETE' }));
    }
  };

  return (
    <Card title={t('title')} subtitle={t('subtitle')}>
      {!data ? (
        <Skeleton className="h-20 rounded-xl" />
      ) : data.connected ? (
        <>
          <p className="flex items-center gap-2 text-[13.5px] font-semibold text-success">
            <Icon name="check" size={15} />
            {t('connected', { bot: data.bot ?? '' })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon="send"
              busy={busy === 'test'}
              onClick={() =>
                void run('test', async () => {
                  await api('/telegram/test', { method: 'POST' });
                  setTested(true);
                  return undefined;
                })
              }
            >
              {t('test')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon="close"
              busy={busy === 'remove'}
              onClick={remove}
            >
              {t('remove')}
            </Button>
          </div>
          {tested && <span className="text-sm font-semibold text-success">{t('tested')}</span>}
        </>
      ) : data.bot ? (
        <>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[13.5px] leading-relaxed text-secondary-foreground">
            <li>{t.rich('openBot', { bot: data.bot, link: link(`https://t.me/${data.bot}`) })}</li>
            <li>{t('comeBack')}</li>
          </ol>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              icon="check"
              busy={busy === 'connect'}
              onClick={() =>
                void run('connect', () =>
                  api<TelegramStatus>('/telegram/connect', { method: 'POST' }),
                )
              }
            >
              {t('check')}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon="close"
              busy={busy === 'remove'}
              onClick={remove}
            >
              {t('otherBot')}
            </Button>
          </div>
        </>
      ) : (
        <form onSubmit={save} className="flex flex-col gap-3">
          <p className="text-[13.5px] leading-relaxed text-muted-foreground">
            {t.rich('create', { link: link('https://t.me/BotFather') })}
          </p>
          <Field label={t('token')} error={fieldError(error, 'token')}>
            {(id) => (
              <Input
                id={id}
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="123456789:AA…"
                value={token}
                onChange={(event) => {
                  setToken(event.target.value);
                }}
              />
            )}
          </Field>
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            icon="send"
            busy={busy === 'save'}
            className="self-start"
          >
            {t('connect')}
          </Button>
        </form>
      )}
      {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
    </Card>
  );
};
