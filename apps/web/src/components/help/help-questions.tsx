'use client';

import { useTranslations } from 'next-intl';
import { Icon } from '../icon';
import type { HelpQuestionsProps } from './help.types';

// The questions people ask, each opening on a tap; all open while the help is searched.
export const HelpQuestions = ({ questions, opened = false }: HelpQuestionsProps) => {
  const t = useTranslations('helpPage');

  return (
    <section
      id="questions"
      data-area="questions"
      className="card flex scroll-mt-28 flex-col gap-2 rounded-[20px] p-5 lg:scroll-mt-6 lg:p-6"
    >
      <h2 className="flex items-center gap-3 pb-2 text-[18px] font-extrabold tracking-[-0.01em]">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-accent-text">
          <Icon name="chat" size={20} />
        </span>
        {t('questions')}
      </h2>
      {questions.map((item) => (
        <details
          key={item.question}
          open={opened || undefined}
          className="group rounded-2xl border border-border"
        >
          <summary className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 text-[14.5px] font-bold [&::-webkit-details-marker]:hidden">
            {item.question}
            <Icon
              name="chevronDown"
              size={18}
              className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            />
          </summary>
          <p className="px-4 pb-4 text-[14px] leading-relaxed text-secondary-foreground">
            {item.answer}
          </p>
        </details>
      ))}
    </section>
  );
};
