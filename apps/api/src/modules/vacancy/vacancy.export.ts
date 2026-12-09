import { translate } from '../../shared/i18n.js';
import { xlsx } from '../../shared/xlsx.js';
import type { XlsxCell } from '../../shared/xlsx.types.js';
import { stageName, stageService } from '../stage/stage.service.js';
import { vacancyService } from './vacancy.service.js';

// Each column: its header's key in /locales (server.export.columns) and its width.
const COLUMNS = [
  ['company', 22],
  ['title', 32],
  ['stage', 14],
  ['salaryMin', 13],
  ['salaryMax', 13],
  ['currency', 8],
  ['period', 9],
  ['format', 11],
  ['location', 14],
  ['seniority', 10],
  ['stack', 30],
  ['source', 12],
  ['nextStep', 28],
  ['nextStepAt', 12],
  ['savedAt', 12],
  ['appliedAt', 12],
  ['stageChangedAt', 13],
  ['url', 40],
] as const;

// The person's vacancies (all, or the ones picked in the table) as an Excel sheet.
export const exportVacancies = async (
  userId: string,
  locale: string | null,
  ids: string[] | undefined,
) => {
  const t = (key: string) => translate(locale, `server.export.${key}`);
  const [stages, vacancies] = await Promise.all([
    stageService.list(userId),
    vacancyService.list(userId, {}),
  ]);
  const stageById = new Map(stages.map((stage) => [stage.id, stage]));
  const picked = ids ? vacancies.filter((vacancy) => ids.includes(vacancy.id)) : vacancies;
  const stageNameOf = (id: string) => {
    const stage = stageById.get(id);
    return stage ? stageName(stage, locale) : '';
  };
  const rows: XlsxCell[][] = picked
    .sort(
      (a, b) =>
        (stageById.get(a.stageId)?.position ?? 0) - (stageById.get(b.stageId)?.position ?? 0) ||
        b.updatedAt.getTime() - a.updatedAt.getTime(),
    )
    .map((vacancy) => [
      vacancy.company?.name ?? '',
      vacancy.title,
      stageNameOf(vacancy.stageId),
      vacancy.salaryMin,
      vacancy.salaryMax,
      vacancy.salaryCurrency,
      vacancy.salaryPeriod ? t(`periods.${vacancy.salaryPeriod}`) : null,
      vacancy.workFormat ? t(`formats.${vacancy.workFormat}`) : null,
      vacancy.location,
      vacancy.seniority,
      vacancy.stack.join(', '),
      vacancy.source,
      vacancy.nextStep,
      vacancy.nextStepAt,
      vacancy.savedAt,
      vacancy.appliedAt,
      vacancy.stageChangedAt,
      vacancy.url,
    ]);

  return xlsx({
    name: t('sheet'),
    columns: COLUMNS.map(([key, width]) => ({ header: t(`columns.${key}`), width })),
    rows,
  });
};
