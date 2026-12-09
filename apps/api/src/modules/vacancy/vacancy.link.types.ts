import type { SalaryPeriod, WorkFormat } from './vacancy.model.js';

// What a job page says about itself; a field the page does not state stays null.
export type LinkPreview = {
  url: string;
  title: string | null;
  companyName: string | null;
  // The company's own site, when the page names one apart from the job board itself.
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

export type JsonObject = Record<string, unknown>;
