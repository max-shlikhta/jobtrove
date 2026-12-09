'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import type { Note } from '@/lib/types';
import { Icon } from '../icon';
import { Button, Card, Textarea } from '../ui';
import type { VacancyPartProps } from './vacancy.types';

const SAVE_DELAY = 800;

type SaveState = 'idle' | 'saving' | 'saved' | { error: unknown };

// The newest note is a field that saves itself as you type; older ones are listed under it.
export const Notes = ({ vacancy, reload }: VacancyPartProps) => {
  const [noteId, setNoteId] = useState<string | null>(vacancy.notes[0]?.id ?? null);
  const [text, setText] = useState(vacancy.notes[0]?.body ?? '');
  const [state, setState] = useState<SaveState>('idle');
  const saved = useRef(text);
  const pending = useRef<Promise<unknown>>(Promise.resolve());
  const older = vacancy.notes.filter((note) => note.id !== noteId);
  const t = useTranslations('notes');
  const format = useFormat();
  const { errorMessage } = useLabels();

  useEffect(() => {
    const body = text.trim();

    if (body === saved.current.trim() || !body) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setState('saving');
      // One save at a time, so a quick second edit does not create a second note.
      pending.current = pending.current.then(async () => {
        try {
          const note = await api<Note>(
            noteId ? `/vacancies/${vacancy.id}/notes/${noteId}` : `/vacancies/${vacancy.id}/notes`,
            { method: noteId ? 'PATCH' : 'POST', body: { body } },
          );
          saved.current = body;
          setNoteId(note.id);
          setState('saved');
        } catch (caught) {
          setState({ error: caught });
        }
      });
    }, SAVE_DELAY);

    return () => {
      window.clearTimeout(timer);
    };
  }, [text, noteId, vacancy.id]);

  const startNew = () => {
    saved.current = '';
    setNoteId(null);
    setText('');
    setState('idle');
    reload();
  };

  const status =
    state === 'saving'
      ? t('saving')
      : state === 'saved' || (state === 'idle' && noteId)
        ? t('saved')
        : typeof state === 'object'
          ? errorMessage(state.error)
          : null;

  return (
    <Card
      title={t('title')}
      action={
        <span className="flex items-center gap-2">
          {status && (
            <span
              className={
                typeof state === 'object'
                  ? 'text-[12.5px] font-semibold text-danger'
                  : 'text-[12.5px] font-semibold text-muted-foreground'
              }
            >
              {status}
            </span>
          )}
          {noteId && text.trim() && (
            <Button size="sm" variant="ghost" icon="plus" onClick={startNew}>
              {t('new')}
            </Button>
          )}
        </span>
      }
    >
      <Textarea
        aria-label={t('note')}
        placeholder={t('placeholder')}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
        className="min-h-24 bg-sunken"
      />
      {older.length > 0 && (
        <ul className="flex flex-col gap-2">
          {older.map((note) => (
            <li key={note.id} className="flex gap-2 rounded-[14px] bg-chip p-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[12px] font-semibold text-muted-foreground">
                  {format.day(note.updatedAt)}
                </span>
                <p className="text-[13.5px] leading-relaxed whitespace-pre-line">{note.body}</p>
              </div>
              <button
                type="button"
                aria-label={t('delete')}
                onClick={() => {
                  void api(`/vacancies/${vacancy.id}/notes/${note.id}`, { method: 'DELETE' }).then(
                    reload,
                  );
                }}
                className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface"
              >
                <Icon name="trash" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
