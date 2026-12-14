'use client';

import { useTranslations } from 'next-intl';
import { type ChangeEvent, type SubmitEvent, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { fromDayInput, toDayInput, todayInput, useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import { Icon } from '../icon';
import type { VacancyFile } from '@/lib/types';
import { Button, Card, ErrorNote, Field, IconButton, Input, Sheet } from '../ui';
import type { VacancyPartProps } from './vacancy.types';

const MAX_BYTES = 8 * 1024 * 1024;

type FileSheetProps = {
  vacancyId: string;
  file: VacancyFile;
  onClose: () => void;
  onSaved: () => void;
};

// A file's name and the day it was sent can be corrected; the file itself is removed from here.
const FileSheet = ({ vacancyId, file, onClose, onSaved }: FileSheetProps) => {
  const [name, setName] = useState(file.name);
  const [day, setDay] = useState(toDayInput(file.sentAt));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('files');
  const { errorMessage } = useLabels();

  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);

    try {
      await task();
      onSaved();
    } catch (caught) {
      setError(caught);
      setBusy(false);
    }
  };

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(() =>
      api(`/vacancies/${vacancyId}/files/${file.id}`, {
        method: 'PATCH',
        body: { name: name.trim(), sentAt: fromDayInput(day, file.sentAt) },
      }),
    );
  };

  const remove = () => {
    if (window.confirm(t('confirmDelete', { name: file.name }))) {
      void run(() => api(`/vacancies/${vacancyId}/files/${file.id}`, { method: 'DELETE' }));
    }
  };

  return (
    <Sheet
      open
      title={t('editTitle')}
      onClose={onClose}
      footer={
        <>
          <Button
            variant="danger"
            icon="trash"
            disabled={busy}
            onClick={remove}
            className="mr-auto"
          >
            {t('remove')}
          </Button>
          <Button type="submit" form="file-form" variant="primary" busy={busy} icon="check">
            {t('save')}
          </Button>
        </>
      }
    >
      <form id="file-form" onSubmit={submit} className="flex flex-col gap-4">
        <Field label={t('name')}>
          {(id) => (
            <Input
              id={id}
              required
              maxLength={255}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          )}
        </Field>
        <Field label={t('sentOn')}>
          {(id) => (
            <Input
              id={id}
              type="date"
              required
              max={todayInput()}
              value={day}
              onChange={(event) => {
                setDay(event.target.value);
              }}
            />
          )}
        </Field>
        {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      </form>
    </Sheet>
  );
};

// What was sent to the company (CV, cover letter, a test task): kept here to download again.
export const Files = ({ vacancy, reload }: VacancyPartProps) => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<VacancyFile | null>(null);
  const t = useTranslations('files');
  const format = useFormat();
  const { errorMessage } = useLabels();

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    if (file.size > MAX_BYTES) {
      setError(t('tooBig', { size: format.fileSize(MAX_BYTES) }));
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/v1/vacancies/${vacancy.id}/files`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'content-type': file.type || 'application/octet-stream',
          'x-file-name': encodeURIComponent(file.name),
        },
        body: file,
      });

      if (!response.ok) {
        throw new ApiError(response.status, 'UPLOAD_FAILED', response.statusText);
      }

      reload();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title={t('title')}
      action={
        <Button
          size="sm"
          icon="upload"
          busy={busy}
          onClick={() => {
            input.current?.click();
          }}
        >
          {t('add')}
        </Button>
      }
    >
      <input ref={input} type="file" className="hidden" onChange={(event) => void upload(event)} />
      {vacancy.files.length === 0 ? (
        <p className="text-[13.5px] text-muted-foreground">{t('empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {vacancy.files.map((file) => (
            <li
              key={file.id}
              className="flex items-center gap-3 rounded-[14px] border border-border bg-sunken p-2.5 pr-1.5"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-danger-soft text-danger">
                <Icon name="file" size={17} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[13.5px] font-extrabold">{file.name}</span>
                <span className="text-[12px] text-muted-foreground">
                  {t('sent', { day: format.day(file.sentAt) })} · {format.fileSize(file.size)}
                </span>
              </span>
              <a
                href={`/api/v1/vacancies/${vacancy.id}/files/${file.id}`}
                aria-label={t('downloadFile', { name: file.name })}
                title={t('download')}
                className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-icon hover:bg-chip"
              >
                <Icon name="download" size={17} />
              </a>
              <IconButton
                icon="edit"
                size="sm"
                variant="ghost"
                label={t('edit', { name: file.name })}
                onClick={() => {
                  setEditing(file);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
      {editing && (
        <FileSheet
          vacancyId={vacancy.id}
          file={editing}
          onClose={() => {
            setEditing(null);
          }}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </Card>
  );
};
