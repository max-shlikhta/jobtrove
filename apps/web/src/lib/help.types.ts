import type { IconName } from '@/components/ui/ui.types';

// A link from a help step to a page of the app.
export type HelpLink = { label: string; href: string };

export type HelpStep = { text: string; link?: HelpLink };

// One topic of the help as /locales writes it: what it is for, how it works step by step, and a
// note worth knowing.
export type HelpTopicText = {
  id: string;
  title: string;
  intro: string;
  steps: HelpStep[];
  note?: string;
};

// The topic with its icon.
export type HelpTopic = HelpTopicText & { icon: IconName };

export type HelpQuestion = { question: string; answer: string };

// One piece of the help a search can find: a topic's intro, step or note, or a question with its
// answer. `area` is where it stands on the help page (a topic's id, or «questions»).
export type HelpEntry = {
  id: string;
  area: string;
  // The topic's title, or the question.
  title: string;
  text: string;
};
