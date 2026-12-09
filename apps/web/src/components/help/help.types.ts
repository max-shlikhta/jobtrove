import type { HelpLink, HelpQuestion, HelpTopic } from '@/lib/help.types';

export type HelpTopicCardProps = { topic: HelpTopic };
export type HelpStepLinkProps = { link: HelpLink };
export type HelpQuestionsProps = {
  questions: HelpQuestion[];
  // While the help is searched, the questions that are left show their answers.
  opened?: boolean;
};
