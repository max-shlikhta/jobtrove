// The API's answers (apps/api/src/modules/*/…dto.ts): update together with the API.
export type User = {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  headline: string | null;
  weeklyGoal: number;
  // The chosen language (a file in /locales); null until the first visit saves the browser's.
  locale: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
  // Sign-in asks for a code from an authenticator app too.
  twoFactor: boolean;
  createdAt: string;
};

export type Providers = { password: boolean; google: boolean; signup: 'open' | 'closed' };

export type StageKind = 'open' | 'offer' | 'rejected' | 'archived';

// A stage's colour family in the design system (globals.css: [data-stage]).
export type StageTone =
  | 'saved'
  | 'applied'
  | 'screening'
  | 'technical'
  | 'test'
  | 'final'
  | 'offer'
  | 'rejected'
  | 'archived';

// name: in the person's language until they rename it (renamed).
export type Stage = {
  id: string;
  key: string;
  name: string;
  renamed: boolean;
  kind: StageKind;
  position: number;
};

export type WorkFormat = 'remote' | 'hybrid' | 'office';
export type SalaryPeriod = 'month' | 'year' | 'hour';

// Who put the vacancy here: the person, Claude through the inbox folder, or an AI agent with a key.
export type AddedBy = 'user' | 'inbox' | 'api';

// A personal key for the agent API (Profile > Integrations); its full text is shown only once.
export type ApiToken = {
  id: string;
  name: string;
  hint: string;
  lastUsedAt: string | null;
  // Made by an app connected through OAuth (an MCP connector), not by the person.
  viaOAuth: boolean;
  // When a personal key stops working; null for a connector's key, which has no end.
  expiresAt: string | null;
  createdAt: string;
};

export type CreatedApiToken = ApiToken & { token: string };

export type VacancySummary = {
  id: string;
  title: string;
  company: { id: string; name: string; website: string | null } | null;
  stageId: string;
  url: string | null;
  source: string | null;
  location: string | null;
  workFormat: WorkFormat | null;
  seniority: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: SalaryPeriod | null;
  stack: string[];
  nextStep: string | null;
  nextStepAt: string | null;
  priority: number;
  addedBy: AddedBy;
  appliedAt: string | null;
  stageChangedAt: string;
  savedAt: string;
  createdAt: string;
  updatedAt: string;
};

export type EventType =
  | 'created'
  | 'stage'
  | 'applied'
  | 'interview'
  | 'message'
  | 'task'
  | 'offer'
  | 'rejection'
  | 'other';

export type VacancyEvent = {
  id: string;
  vacancyId: string;
  type: EventType;
  title: string;
  details: string | null;
  occurredAt: string;
  durationMinutes: number | null;
  participants: string | null;
  rating: number | null;
  feedback: string | null;
  stageId: string | null;
  createdAt: string;
};

export type Note = { id: string; body: string; createdAt: string; updatedAt: string };

export type Contact = {
  id: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  link: string | null;
};

export type VacancyFile = {
  id: string;
  vacancyId: string;
  name: string;
  contentType: string;
  size: number;
  sentAt: string;
  createdAt: string;
};

// One line of the preparation checklist of a vacancy.
export type PrepItem = { text: string; done: boolean };

export type Vacancy = VacancySummary & {
  employment: string | null;
  description: string | null;
  requirements: string[];
  benefits: string[];
  prep: PrepItem[];
  events: VacancyEvent[];
  notes: Note[];
  contacts: Contact[];
  files: VacancyFile[];
};

type Mention = { vacancyId: string; title: string; company: string; stageId: string };

export type FunnelRow = { stageId: string; count: number };

export type DashboardWeek = {
  start: string;
  applied: number;
  interviews: number;
  active: number;
  interviewRate: number | null;
  responseDays: number | null;
};

export type Dashboard = {
  stageCounts: { stageId: string; count: number }[];
  active: number;
  interviewing: number;
  week: { start: string; applied: number; goal: number; perDay: number[] };
  interviewRate: number | null;
  averageResponseDays: number | null;
  funnel: FunnelRow[];
  offers: number;
  rejections: number;
  attention: (Mention & { reason: 'overdue' | 'silent' | 'not_applied'; at: string | null })[];
  upcoming: (Mention & { what: string; type: string; at: string | null })[];
  totalVacancies: number;
  lastActivityAt: string | null;
  weeks: DashboardWeek[];
  streak: number;
  activeDelta: number;
  interviewRateDelta: number | null;
  responseDaysDelta: number | null;
  funnels: { week: FunnelRow[]; month: FunnelRow[]; all: FunnelRow[] };
  sources: {
    source: string;
    applied: number;
    interviews: number;
    offers: number;
    // Average days from applying to the first answer; null before any answer.
    responseDays: number | null;
  }[];
  eventsThisWeek: number;
};

export type CalendarItem = {
  id: string;
  kind: 'event' | 'next_step' | 'applied';
  type: string;
  vacancyId: string;
  vacancyTitle: string;
  company: string;
  stageId: string;
  title: string;
  at: string;
  durationMinutes: number | null;
  participants: string | null;
};

// What a job page says about itself (POST /vacancies/link-preview); unknown fields are null.
export type LinkPreview = {
  url: string;
  title: string | null;
  companyName: string | null;
  companyWebsite: string | null;
  location: string | null;
  workFormat: WorkFormat | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: SalaryPeriod | null;
  stack: string[];
  requirements: string[];
  description: string | null;
};

// An app asking to connect through OAuth, as the consent page shows it.
export type OAuthConsent = { clientName: string | null; redirectHost: string };
