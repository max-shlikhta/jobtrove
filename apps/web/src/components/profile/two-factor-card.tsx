'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { api } from '@/lib/api';
import { useLabels } from '@/lib/labels';
import { useSession } from '@/lib/session';
import type { User } from '@/lib/types';
import { Icon } from '../icon';
import { Button, Card, ErrorNote, Field, Input } from '../ui';
import type { TwoFactorSetup } from './profile.types';
import { QrCode } from './qr-code';

// Two-factor sign-in as an option: a secret for an authenticator app, then a code from it.
export const TwoFactorCard = () => {
  const { user, setUser } = useSession();
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('twoFactor');
  const { errorMessage, fieldError } = useLabels();

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);

    try {
      await task();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const start = () =>
    run(async () => {
      setSetup(await api<TwoFactorSetup>('/auth/me/two-factor/setup', { method: 'POST' }));
    });

  const confirm = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(async () => {
      setUser(
        await api<User>(`/auth/me/two-factor/${user.twoFactor ? 'disable' : 'enable'}`, {
          method: 'POST',
          body: { code: code.trim() },
        }),
      );
      setSetup(null);
      setCode('');
    });
  };

  const codeField = (
    <form onSubmit={confirm} className="flex flex-col gap-3">
      <Field label={t('code')} error={fieldError(error, 'code')}>
        {(id) => (
          <Input
            id={id}
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            placeholder="123456"
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
            }}
          />
        )}
      </Field>
      {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      <Button
        type="submit"
        size="sm"
        variant={user.twoFactor ? 'danger' : 'primary'}
        icon={user.twoFactor ? 'close' : 'check'}
        busy={busy}
        className="self-start"
      >
        {user.twoFactor ? t('disable') : t('enable')}
      </Button>
    </form>
  );

  return (
    <Card title={t('title')} subtitle={user.twoFactor ? t('onSubtitle') : t('offSubtitle')}>
      {user.twoFactor ? (
        <>
          <p className="flex items-center gap-2 text-[13.5px] font-semibold text-success">
            <Icon name="check" size={15} />
            {t('protected')}
          </p>
          {codeField}
        </>
      ) : setup ? (
        <>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-[13.5px] leading-relaxed text-secondary-foreground">
            <li>
              {t('scan')}
              <QrCode
                text={setup.url}
                label={t('qrLabel')}
                className="mt-2 block size-44 rounded-xl border border-border"
              />
              <span className="mt-2 block">{t('orKey')}</span>
              <code className="mt-1.5 block rounded-lg bg-chip px-3 py-2 font-mono text-[14px] font-bold tracking-wider break-all text-foreground select-all">
                {setup.secret.match(/.{1,4}/g)?.join(' ')}
              </code>
              <a
                href={setup.url}
                className="mt-1 inline-block font-bold text-accent-text lg:hidden"
              >
                {t('openOnPhone')}
              </a>
            </li>
            <li>{t('enterCode')}</li>
          </ol>
          {codeField}
        </>
      ) : (
        <>
          {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
          <Button
            variant="secondary"
            size="sm"
            icon="key"
            busy={busy}
            onClick={() => void start()}
            className="self-start"
          >
            {t('setUp')}
          </Button>
        </>
      )}
    </Card>
  );
};
