'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { api } from '@/lib/api';
import { useLabels } from '@/lib/labels';
import { useSession } from '@/lib/session';
import { Button, Card, ErrorNote, Field, PasswordInput } from '../ui';

// Change the password, or add one to a Google account.
export const PasswordCard = () => {
  const { user, setUser } = useSession();
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [state, setState] = useState<{ busy: boolean; done: boolean; error: unknown }>({
    busy: false,
    done: false,
    error: null,
  });
  const t = useTranslations('passwordCard');
  const { errorMessage, fieldError } = useLabels();

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setState({ busy: true, done: false, error: null });

    try {
      await api('/auth/me/password', {
        method: 'POST',
        body: {
          ...(user.hasPassword && { currentPassword: passwords.currentPassword }),
          newPassword: passwords.newPassword,
        },
      });
      setPasswords({ currentPassword: '', newPassword: '' });
      setState({ busy: false, done: true, error: null });
      setUser({ ...user, hasPassword: true });
    } catch (caught) {
      setState({ busy: false, done: false, error: caught });
    }
  };

  return (
    <Card
      title={t('title')}
      subtitle={
        user.hasPassword ? (user.hasGoogle ? t('emailAndGoogle') : t('email')) : t('googleOnly')
      }
    >
      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        {user.hasPassword && (
          <Field label={t('current')} error={fieldError(state.error, 'currentPassword')}>
            {(id) => (
              <PasswordInput
                id={id}
                required
                autoComplete="current-password"
                value={passwords.currentPassword}
                onChange={(event) => {
                  setPasswords((current) => ({ ...current, currentPassword: event.target.value }));
                }}
              />
            )}
          </Field>
        )}
        <Field label={t('new')} hint={t('newHint')}>
          {(id) => (
            <PasswordInput
              id={id}
              required
              minLength={10}
              autoComplete="new-password"
              value={passwords.newPassword}
              onChange={(event) => {
                setPasswords((current) => ({ ...current, newPassword: event.target.value }));
              }}
            />
          )}
        </Field>
        {state.error !== null && <ErrorNote>{errorMessage(state.error)}</ErrorNote>}
        <div className="flex items-center gap-3">
          <Button type="submit" variant="secondary" size="sm" icon="key" busy={state.busy}>
            {user.hasPassword ? t('change') : t('add')}
          </Button>
          {state.done && <span className="text-sm font-semibold text-success">{t('done')}</span>}
        </div>
      </form>
    </Card>
  );
};
