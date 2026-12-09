'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useDeferredValue, useState } from 'react';
import { AppHeader } from '@/components/app-shell';
import { HelpQuestions } from '@/components/help/help-questions';
import { HelpTopicCard } from '@/components/help/help-topic';
import { Icon } from '@/components/icon';
import { SearchHighlight } from '@/components/search/search-highlight';
import { EmptyState } from '@/components/ui';
import { useHelp } from '@/lib/help';
import { matches, searchTerms } from '@/lib/search';

const CHIP =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-[13px] font-bold whitespace-nowrap text-secondary-foreground hover:bg-chip';

// How every part of Jobtrove works, a topic per card, and the questions people ask. The chips on
// top jump to a topic; pages point to one by its anchor (/help#telegram). The field in the header
// leaves only the topics and questions that hold what was typed, its words marked; the quick
// search opens a result here with ?find= (the words) and ?at= (the topic), as a phone's settings
// search does.
const HelpView = () => {
  const params = useSearchParams();
  const find = params.get('find') ?? '';
  const [query, setQuery] = useState('');
  const typed = useDeferredValue(query.trim());
  const terms = searchTerms(typed);
  const t = useTranslations('helpPage');
  const help = useHelp();
  const topics = help.topics.filter((topic) =>
    matches(
      [topic.title, topic.intro, ...topic.steps.map((step) => step.text), topic.note ?? ''].join(
        ' ',
      ),
      terms,
    ),
  );
  const questions = help.questions.filter((item) =>
    matches(`${item.question} ${item.answer}`, terms),
  );

  return (
    <>
      <AppHeader
        eyebrow={t('eyebrow')}
        title={t('title')}
        search={{ value: query, onChange: setQuery }}
      />
      <SearchHighlight
        query={typed || find}
        reveal={!typed && Boolean(find)}
        area={params.get('at')}
      />
      {!typed && (
        <nav aria-label={t('topics')} className="flex flex-wrap gap-2">
          {help.topics.map((topic) => (
            <a key={topic.id} href={`#${topic.id}`} className={CHIP}>
              <Icon name={topic.icon} size={15} className="text-muted-foreground" />
              {topic.title}
            </a>
          ))}
          <a href="#questions" className={CHIP}>
            <Icon name="chat" size={15} className="text-muted-foreground" />
            {t('questions')}
          </a>
        </nav>
      )}
      {topics.length === 0 && questions.length === 0 && (
        <EmptyState icon="help" title={t('emptyTitle')}>
          {t('emptyText')}
        </EmptyState>
      )}
      {/* Wide: the topics in two columns that they fill in turn, the questions under them. */}
      {topics.length > 0 && (
        <div className="appear-list flex flex-col gap-4 lg:block lg:columns-2 lg:gap-5 lg:*:mb-5 lg:*:break-inside-avoid">
          {topics.map((topic) => (
            <HelpTopicCard key={topic.id} topic={topic} />
          ))}
        </div>
      )}
      {questions.length > 0 && <HelpQuestions questions={questions} opened={Boolean(typed)} />}
    </>
  );
};

// useSearchParams needs a Suspense boundary when the page is built.
const HelpPage = () => (
  <Suspense>
    <HelpView />
  </Suspense>
);

export default HelpPage;
