'use client';

import { type SubmitEvent, useState } from 'react';
import { api } from '@/lib/api';
import { useTranslations } from 'next-intl';
import { useLabels } from '@/lib/labels';
import { useSession } from '@/lib/session';
import type { User } from '@/lib/types';
import { Button, Card, ErrorNote, Field, Input } from '../ui';

// The name and the line under it in the menu.
export const AboutCard = () => {
  const { user, setUser } = useSession();
  const [form, setForm] = useState({ name: user.name ?? '', headline: user.headline ?? '' });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('aboutCard');
  const { errorMessage } = useLabels();

  const save = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);

    try {
      setUser(
        await api<User>('/auth/me', {
          method: 'PATCH',
          body: { name: form.name.trim() || null, headline: form.headline.trim() || null },
        }),
      );
      setSaved(true);
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const set = (field: keyof typeof form) => (event: { target: { value: string } }) => {
    setSaved(false);
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  return (
    <Card title={t('title')}>
      <form onSubmit={(event) => void save(event)} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('name')}>
            {(id) => <Input id={id} value={form.name} onChange={set('name')} autoComplete="name" />}
          </Field>
          <Field label={t('headline')} hint={t('headlineHint')}>
            {(id) => (
              <Input
                id={id}
                value={form.headline}
                onChange={set('headline')}
                placeholder={t('headlinePlaceholder')}
              />
            )}
          </Field>
        </div>
        {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
        <div className="flex items-center gap-3">
          <Button type="submit" variant="primary" size="sm" busy={busy} icon="check">
            {t('save')}
          </Button>
          {saved && <span className="text-sm font-semibold text-success">{t('saved')}</span>}
        </div>
      </form>
    </Card>
  );
};
