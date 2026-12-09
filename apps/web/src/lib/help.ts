import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import type { IconName } from '@/components/ui/ui.types';
import type { HelpEntry, HelpQuestion, HelpTopic, HelpTopicText } from './help.types';

// The words of the help page (app/(app)/help) are in /locales (help.topics, help.questions): a
// topic per part of the app, then the questions people ask. Keep them in step with what the app
// does, in every language. Here: each topic's icon.
const ICONS: Record<string, IconName> = {
  start: 'sparkle',
  add: 'link',
  board: 'board',
  vacancy: 'briefcase',
  vacancies: 'list',
  overview: 'overview',
  calendar: 'calendar',
  telegram: 'send',
  agents: 'key',
  profile: 'user',
  'two-factor': 'key',
  search: 'search',
  install: 'download',
};

// Every piece of the help as the quick search finds it, each pointing to where it stands.
const entriesOf = (topics: HelpTopic[], questions: HelpQuestion[]): HelpEntry[] => [
  ...topics.flatMap((topic) => [
    { id: `${topic.id}-intro`, area: topic.id, title: topic.title, text: topic.intro },
    ...topic.steps.map((step, index) => ({
      id: `${topic.id}-${String(index)}`,
      area: topic.id,
      title: topic.title,
      text: step.text,
    })),
    ...(topic.note
      ? [{ id: `${topic.id}-note`, area: topic.id, title: topic.title, text: topic.note }]
      : []),
  ]),
  ...questions.map((item, index) => ({
    id: `question-${String(index)}`,
    area: 'questions',
    title: item.question,
    text: item.answer,
  })),
];

// The help in the app's language: its topics, its questions and what the search finds in them.
export const useHelp = () => {
  const t = useTranslations('help');

  return useMemo(() => {
    const topics = (t.raw('topics') as HelpTopicText[]).map((topic): HelpTopic => ({
      ...topic,
      icon: ICONS[topic.id] ?? 'help',
    }));
    const questions = t.raw('questions') as HelpQuestion[];
    return { topics, questions, entries: entriesOf(topics, questions) };
  }, [t]);
};
