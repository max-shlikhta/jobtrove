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

const EMPTY = { name: '', role: '', link: '', email: '', phone: '' };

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

const toForm = (contact: Contact) => ({
  name: contact.name,
  role: contact.role ?? '',
  link: contact.link ?? '',
  email: contact.email ?? '',
  phone: contact.phone ?? '',
});

type ContactRowProps = { contact: Contact; onEdit: () => void };

const ContactRow = ({ contact, onEdit }: ContactRowProps) => {
  const t = useTranslations('contacts');
  const link = contact.link ? linkLabel(contact.link, t('profile')) : null;

  return (
    <li className="group flex items-center gap-3">
      <button
        type="button"
        onClick={onEdit}
        aria-label={t('edit', { name: contact.name })}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
      >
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
          {(contact.role ?? contact.phone) && (
            <span className="truncate text-[12.5px] text-muted-foreground">
              {[contact.role, contact.phone].filter(Boolean).join(' · ')}
            </span>
          )}
        </span>
      </button>
      {contact.link && link && (
        <LinkButton href={contact.link} external size="sm" icon={link.icon}>
          {link.label}
        </LinkButton>
      )}
      {contact.phone && (
        <a
          href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
          aria-label={t('call', { name: contact.name })}
          title={contact.phone}
          className="btn-secondary inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-icon"
        >
          <Icon name="phone" size={16} />
        </a>
      )}
      {contact.email && (
        <a
          href={`mailto:${contact.email}`}
          aria-label={t('write', { name: contact.name })}
          title={contact.email}
          className="btn-secondary inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] text-icon"
        >
          <Icon name="mail" size={16} />
        </a>
      )}
      <IconButton
        icon="edit"
        size="sm"
        variant="ghost"
        label={t('edit', { name: contact.name })}
        onClick={onEdit}
        className="lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
      />
    </li>
  );
};

// Who is on the other side: added and changed in one sheet, removed from it after a confirmation.
export const Contacts = ({ vacancy, reload }: VacancyPartProps) => {
  // null: the sheet is closed; 'new': a new contact; otherwise the contact being changed.
  const [editing, setEditing] = useState<Contact | 'new' | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const t = useTranslations('contacts');
  const { errorMessage } = useLabels();
  const current = editing !== null && editing !== 'new' ? editing : null;

  const open = (contact: Contact | 'new') => {
    setForm(contact === 'new' ? EMPTY : toForm(contact));
    setError(null);
    setEditing(contact);
  };

  const close = () => {
    setEditing(null);
  };

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    // A cleared field removes the value from a saved contact; a new one simply leaves it out.
    const optional = (value: string) => (value.trim() ? value.trim() : current ? null : undefined);

    try {
      await api(
        current
          ? `/vacancies/${vacancy.id}/contacts/${current.id}`
          : `/vacancies/${vacancy.id}/contacts`,
        {
          method: current ? 'PATCH' : 'POST',
          body: {
            name: form.name,
            role: optional(form.role),
            link: optional(form.link),
            email: optional(form.email),
            phone: optional(form.phone),
          },
        },
      );
      close();
      reload();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!current || !window.confirm(t('confirmDelete', { name: current.name }))) {
      return;
    }

    setBusy(true);

    try {
      await api(`/vacancies/${vacancy.id}/contacts/${current.id}`, { method: 'DELETE' });
      close();
      reload();
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const set = (field: keyof typeof EMPTY) => (event: { target: { value: string } }) => {
    setForm((value) => ({ ...value, [field]: event.target.value }));
  };

  return (
    <Card
      title={t('title')}
      action={
        <Button
          size="sm"
          icon="plus"
          onClick={() => {
            open('new');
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
              onEdit={() => {
                open(contact);
              }}
            />
          ))}
        </ul>
      )}
      <Sheet
        open={editing !== null}
        title={current ? t('editTitle') : t('new')}
        onClose={close}
        footer={
          <>
            {current && (
              <Button
                variant="danger"
                icon="trash"
                disabled={busy}
                onClick={() => void remove()}
                className="mr-auto"
              >
                {t('remove')}
              </Button>
            )}
            <Button type="submit" form="contact-form" variant="primary" busy={busy} icon="check">
              {t('save')}
            </Button>
          </>
        }
      >
        <form
          id="contact-form"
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
          <Field label={t('phone')}>
            {(id) => (
              <Input
                id={id}
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={set('phone')}
                placeholder="+380"
              />
            )}
          </Field>
          {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
        </form>
      </Sheet>
    </Card>
  );
};
