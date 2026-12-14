import type { SalaryPeriod, Vacancy, WorkFormat } from '@/lib/types';

export type VacancyFormProps = {
  open: boolean;
  vacancy?: Vacancy;
  // A new vacancy lands in this stage (a board column's "+"); the first stage otherwise.
  stageId?: string | undefined;
  // A link handed over from the browser button or «Поділитися»: filled in and read at once.
  initialUrl?: string | undefined;
  // An AI agent is already connected: the tip on top then only reminds, without «how to connect».
  agentConnected?: boolean;
  onClose: () => void;
  onSaved: (vacancy: Vacancy) => void;
};

export type Draft = {
  url: string;
  source: string;
  employment: string;
  title: string;
  companyName: string;
  companyWebsite: string;
  workFormat: WorkFormat | '';
  location: string;
  seniority: string;
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: string;
  salaryPeriod: SalaryPeriod;
  stack: string;
  requirements: string;
  benefits: string;
  description: string;
};

// What a read page filled in, named by its key in the «vacancyForm.filledFields» messages.
export type FilledField =
  | 'title'
  | 'company'
  | 'website'
  | 'format'
  | 'city'
  | 'salary'
  | 'stack'
  | 'requirements'
  | 'description';

export type ReadState = 'idle' | 'busy' | { filled: FilledField[] } | { error: unknown };
