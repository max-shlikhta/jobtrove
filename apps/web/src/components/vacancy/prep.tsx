'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { api } from '@/lib/api';
import { useLabels } from '@/lib/labels';
import type { PrepItem, Vacancy } from '@/lib/types';
import { Icon } from '../icon';
import { Card, Checkbox, cx, ErrorNote, IconButton, Input } from '../ui';
import type { PrepProps } from './vacancy.types';

// Default stages with ready ideas in «prep.ideas».
const IDEA_STAGES = [
  'saved',
  'applied',
  'screening',
  'technical',
  'test_task',
  'final',
  'offer',
] as const;

// The checklist for what comes next; it is saved with every tick.
export const Prep = ({ vacancy, stage, onSaved }: PrepProps) => {
  const [items, setItems] = useState<PrepItem[]>(vacancy.prep);
  const [text, setText] = useState('');
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('prep');
  const { errorMessage } = useLabels();
  // Common things to get ready for each default stage: offered to pick from, never added on
  // their own.
  const ideaKey = IDEA_STAGES.find((key) => key === stage?.key);
  const ideas = ((ideaKey ? t.raw(`ideas.${ideaKey}`) : []) as string[]).filter(
    (idea) => !items.some((item) => item.text === idea),
  );
  const done = items.filter((item) => item.done).length;
  // The item whose text is being changed in place.
  const [editing, setEditing] = useState<number | null>(null);

  const save = async (next: PrepItem[]) => {
    setItems(next);
    setError(null);

    try {
      onSaved(
        await api<Vacancy>(`/vacancies/${vacancy.id}`, { method: 'PATCH', body: { prep: next } }),
      );
    } catch (caught) {
      setError(caught);
      setItems(vacancy.prep);
    }
  };

  const rename = (index: number, value: string) => {
    const next = value.trim();
    setEditing(null);

    if (next && next !== items[index]?.text) {
      void save(items.map((one, at) => (at === index ? { ...one, text: next } : one)));
    }
  };

  const add = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = text.trim();

    if (value) {
      setText('');
      void save([...items, { text: value, done: false }]);
    }
  };

  return (
    <Card
      title={t('title')}
      subtitle={
        items.length > 0
          ? t('progress', { done, total: items.length })
          : stage
            ? t('before', { stage: stage.name })
            : undefined
      }
    >
      {items.length > 0 && (
        <ul className="flex flex-col gap-1">
          {items.map((item, index) => (
            <li
              key={`${item.text}-${String(index)}`}
              className="group flex items-center gap-3 rounded-xl px-1 py-1"
            >
              <Checkbox
                checked={item.done}
                label={item.text}
                onChange={(checked) => {
                  void save(
                    items.map((one, at) => (at === index ? { ...one, done: checked } : one)),
                  );
                }}
              />
              {editing === index ? (
                <Input
                  aria-label={t('editItem', { item: item.text })}
                  autoFocus
                  maxLength={200}
                  defaultValue={item.text}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      event.currentTarget.blur();
                    }

                    if (event.key === 'Escape') {
                      setEditing(null);
                    }
                  }}
                  onBlur={(event) => {
                    rename(index, event.currentTarget.value);
                  }}
                  className="h-10! min-w-0 flex-1 text-[14px]"
                />
              ) : (
                <button
                  type="button"
                  title={t('editItem', { item: item.text })}
                  onClick={() => {
                    setEditing(index);
                  }}
                  className={cx(
                    'min-w-0 flex-1 cursor-text text-left text-[14px] font-semibold wrap-anywhere',
                    item.done && 'text-muted-foreground line-through',
                  )}
                >
                  {item.text}
                </button>
              )}
              <IconButton
                icon="close"
                label={t('remove', { item: item.text })}
                variant="ghost"
                size="sm"
                className="opacity-60 group-hover:opacity-100"
                onClick={() => {
                  void save(items.filter((_, at) => at !== index));
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex gap-2">
        <Input
          value={text}
          maxLength={200}
          placeholder={t('placeholder')}
          aria-label={t('newItem')}
          onChange={(event) => {
            setText(event.target.value);
          }}
          className="min-w-0 flex-1"
        />
        <IconButton icon="plus" label={t('add')} type="submit" disabled={!text.trim()} />
      </form>
      {ideas.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {ideas.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => {
                void save([...items, { text: idea, done: false }]);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-border-strong px-3 text-[12.5px] font-semibold text-secondary-foreground hover:border-accent hover:text-accent-text"
            >
              <Icon name="plus" size={13} />
              {idea}
            </button>
          ))}
        </div>
      )}
      {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
    </Card>
  );
};
