'use client';

import { useTranslations } from 'next-intl';
import { type ChangeEvent, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import { Icon } from '../icon';
import { Button, Card, ErrorNote, IconButton } from '../ui';
import type { VacancyPartProps } from './vacancy.types';

const MAX_BYTES = 8 * 1024 * 1024;

// What was sent to the company (CV, cover letter, a test task): kept here to download again.
export const Files = ({ vacancy, reload }: VacancyPartProps) => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
                icon="trash"
                size="sm"
                variant="ghost"
                label={t('delete', { name: file.name })}
                onClick={() => {
                  void api(`/vacancies/${vacancy.id}/files/${file.id}`, { method: 'DELETE' }).then(
                    reload,
                  );
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </Card>
  );
};
