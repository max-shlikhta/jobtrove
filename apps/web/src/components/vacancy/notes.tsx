'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { api } from '@/lib/api';
import { enterToSave } from '@/lib/enter-to-save';
import { useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import type { Note } from '@/lib/types';
import { Button, Card, ErrorNote, IconButton, Textarea } from '../ui';
import type { VacancyPartProps } from './vacancy.types';

type NoteRowProps = {
  vacancyId: string;
  note: Note;
  onChanged: () => void;
  onError: (error: unknown) => void;
};

// A note in the list: its text opens for editing in place and saves on Enter or on leaving it.
const NoteRow = ({ vacancyId, note, onChanged, onError }: NoteRowProps) => {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.body);
  const [busy, setBusy] = useState(false);
  const t = useTranslations('notes');
  const format = useFormat();

  const save = async () => {
    const body = text.trim();
    setEditing(false);

    if (!body || body === note.body) {
      setText(note.body);
      return;
    }

    setBusy(true);

    try {
      await api(`/vacancies/${vacancyId}/notes/${note.id}`, { method: 'PATCH', body: { body } });
      onChanged();
    } catch (caught) {
      setText(note.body);
      onError(caught);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(t('confirmDelete'))) {
      return;
    }

    try {
      await api(`/vacancies/${vacancyId}/notes/${note.id}`, { method: 'DELETE' });
      onChanged();
    } catch (caught) {
      onError(caught);
    }
  };

  return (
    <li className="group flex gap-2 rounded-[14px] bg-chip p-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[12px] font-semibold text-muted-foreground">
          {format.day(note.updatedAt)}
          {busy && ` · ${t('saving')}`}
        </span>
        {editing ? (
          <Textarea
            aria-label={t('note')}
            autoFocus
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setText(note.body);
                setEditing(false);
                return;
              }

              enterToSave(event, () => void save());
            }}
            onBlur={() => void save()}
            className="min-h-20 bg-surface"
          />
        ) : (
          <button
            type="button"
            title={t('edit')}
            onClick={() => {
              setEditing(true);
            }}
            className="cursor-text text-left text-[13.5px] leading-relaxed wrap-anywhere whitespace-pre-line"
          >
            {text}
          </button>
        )}
      </div>
      {!editing && (
        <div className="flex shrink-0 flex-col gap-1 lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
          <IconButton
            icon="edit"
            size="sm"
            variant="ghost"
            label={t('edit')}
            onClick={() => {
              setEditing(true);
            }}
          />
          <IconButton
            icon="trash"
            size="sm"
            variant="ghost"
            label={t('delete')}
            onClick={() => void remove()}
          />
        </div>
      )}
    </li>
  );
};

// A field for a new note on top (Enter or leaving it adds the note at once), the notes under it,
// each editable in place.
export const Notes = ({ vacancy, reload }: VacancyPartProps) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // Enter and the blur that follows a tap on «Додати» must not add the same note twice.
  const adding = useRef(false);
  const t = useTranslations('notes');
  const { errorMessage } = useLabels();

  const add = async () => {
    const body = text.trim();

    if (!body || adding.current) {
      return;
    }

    adding.current = true;
    setBusy(true);
    setError(null);

    try {
      await api(`/vacancies/${vacancy.id}/notes`, { method: 'POST', body: { body } });
      setText('');
      reload();
    } catch (caught) {
      setError(caught);
    } finally {
      adding.current = false;
      setBusy(false);
    }
  };

  return (
    <Card title={t('title')}>
      <div className="flex flex-col gap-2">
        <Textarea
          aria-label={t('note')}
          placeholder={t('placeholder')}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
          onKeyDown={(event) => {
            enterToSave(event, () => void add());
          }}
          onBlur={() => void add()}
          className="min-h-20 bg-sunken"
        />
        {text.trim() && (
          <div className="flex items-center justify-between gap-2">
            <span className="hidden text-[12px] text-muted-foreground lg:inline">
              {t('enterHint')}
            </span>
            <Button
              size="sm"
              variant="primary"
              icon="plus"
              busy={busy}
              // Keeps the field's blur from adding the note before the tap does.
              onMouseDown={(event) => {
                event.preventDefault();
              }}
              onClick={() => void add()}
              className="ml-auto"
            >
              {t('add')}
            </Button>
          </div>
        )}
      </div>
      {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {vacancy.notes.length > 0 && (
        <ul className="flex flex-col gap-2">
          {vacancy.notes.map((note) => (
            <NoteRow
              key={`${note.id}-${note.updatedAt}`}
              vacancyId={vacancy.id}
              note={note}
              onChanged={reload}
              onError={setError}
            />
          ))}
        </ul>
      )}
    </Card>
  );
};
