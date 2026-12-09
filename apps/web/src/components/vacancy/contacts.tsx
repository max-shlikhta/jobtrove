'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { api } from '@/lib/api';
import { initials } from '@/lib/events';
import { useLabels } from '@/lib/labels';
import { monogram } from '@/lib/monogram';
import type { Contact } from '@/lib/types';
import { Icon } from '../icon';
import { Button, Card, cx, ErrorNote, Field, IconButton, Input, LinkButton, Sheet } from '../ui';
import type { IconName } from '../ui/ui.types';
import type { VacancyPartProps } from './vacancy.types';

const EMPTY = { name: '', role: '', link: '', email: '' };

// The profile link named after where it leads.
const linkLabel = (link: string, profile: string): { label: string; icon: IconName } => {
  const host = URL.canParse(link) ? new URL(link).hostname.replace(/^www\./, '') : '';

  if (host === 't.me' || host.endsWith('telegram.org')) {
    return { label: 'Telegram', icon: 'send' };
  }

  if (host.endsWith('linkedin.com')) {
    return { label: 'LinkedIn', icon: 'external' };
  }

  return { label: profile, icon: 'external' };
};

const ContactRow = ({ contact, onRemove }: { contact: Contact; onRemove: () => void }) => {
  const t = useTranslations('contacts');
  const link = contact.link ? linkLabel(contact.link, t('profile')) : null;

  return (
    <li className="group flex items-center gap-3">
      <span
        aria-hidden="true"
        className={cx(
          monogram(contact.name).tint,
          'company-tile flex size-9 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold',
        )}
      >
        {initials(contact.name)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[14px] font-extrabold">{contact.name}</span>
        {contact.role && (
          <span className="truncate text-[12.5px] text-muted-foreground">{contact.role}</span>
        )}
      </span>
      {contact.link && link && (
        <LinkButton href={contact.link} external size="sm" icon={link.icon}>
          {link.label}
        </LinkButton>
      )}
      {contact.email && (
        <a
          href={`mailto:${contact.email}`}
          aria-label={t('write', { name: contact.name })}
          title={contact.email}
          className="btn-secondary inline-flex size-9 items-center justify-center rounded-[10px] text-icon"
        >
          <Icon name="mail" size={16} />
        </a>
      )}
      <IconButton
        icon="trash"
        size="sm"
        variant="ghost"
        label={t('delete', { name: contact.name })}
        onClick={onRemove}
        className="lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
      />
    </li>
  );
};

export const Contacts = ({ vacancy, reload }: VacancyPartProps) => {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const t = useTranslations('contacts');
  const { errorMessage } = useLabels();

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      await api(`/vacancies/${vacancy.id}/contacts`, {
        method: 'POST',
        body: {
          name: form.name,
          ...(form.role.trim() && { role: form.role }),
          ...(form.link.trim() && { link: form.link }),
          ...(form.email.trim() && { email: form.email }),
        },
      });
      setForm(EMPTY);
      setAdding(false);
      reload();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const set = (field: keyof typeof EMPTY) => (event: { target: { value: string } }) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  return (
    <Card
      title={t('title')}
      action={
        <Button
          size="sm"
          icon="plus"
          onClick={() => {
            setAdding(true);
          }}
        >
          {t('add')}
        </Button>
      }
    >
      {vacancy.contacts.length === 0 ? (
        <p className="text-[13.5px] text-muted-foreground">{t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {vacancy.contacts.map((contact) => (
            <ContactRow
              key={contact.id}
              contact={contact}
              onRemove={() => {
                void api(`/vacancies/${vacancy.id}/contacts/${contact.id}`, {
                  method: 'DELETE',
                }).then(reload);
              }}
            />
          ))}
        </ul>
      )}
      <Sheet
        open={adding}
        title={t('new')}
        onClose={() => {
          setAdding(false);
        }}
        footer={
          <Button type="submit" form="contact-new" variant="primary" busy={busy} icon="check">
            {t('save')}
          </Button>
        }
      >
        <form
          id="contact-new"
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-4"
        >
          <Field label={t('name')}>
            {(id) => <Input id={id} required value={form.name} onChange={set('name')} />}
          </Field>
          <Field label={t('role')}>
            {(id) => (
              <Input
                id={id}
                placeholder={t('rolePlaceholder')}
                value={form.role}
                onChange={set('role')}
              />
            )}
          </Field>
          <Field label={t('link')} hint="LinkedIn, Telegram">
            {(id) => (
              <Input
                id={id}
                type="url"
                value={form.link}
                onChange={set('link')}
                placeholder="https://"
              />
            )}
          </Field>
          <Field label="Email">
            {(id) => <Input id={id} type="email" value={form.email} onChange={set('email')} />}
          </Field>
          {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
        </form>
      </Sheet>
    </Card>
  );
};
