import type { Stage } from '../stage/stage.model.js';
import { stageName } from '../stage/stage.service.js';
import { toVacancyDto, toVacancySummaryDto } from '../vacancy/vacancy.dto.js';
import type { Vacancy } from '../vacancy/vacancy.model.js';
import type { vacancyService } from '../vacancy/vacancy.service.js';
import type { AgentContext } from './agent.types.js';

type Detail = Awaited<ReturnType<typeof vacancyService.get>>;

// What an agent reads: the stage by key and name (it never needs ids for stages) and the
// vacancy's page in the app, to give the person a link.
type Context = Pick<AgentContext, 'appUrl' | 'locale'>;

const extras = (vacancy: Vacancy, stages: Map<string, Stage>, context: Context) => {
  const stage = stages.get(vacancy.stageId);
  return {
    stage: stage
      ? { key: stage.key, name: stageName(stage, context.locale), kind: stage.kind }
      : null,
    appUrl: `${context.appUrl}/vacancies/${vacancy.id}`,
  };
};

export const toAgentSummaryDto = (
  vacancy: Vacancy,
  stages: Map<string, Stage>,
  context: Context,
) => ({
  ...toVacancySummaryDto(vacancy),
  ...extras(vacancy, stages, context),
});

export const toAgentVacancyDto = (
  detail: Detail,
  stages: Map<string, Stage>,
  context: Context,
) => ({
  ...toVacancyDto(detail.vacancy, detail),
  ...extras(detail.vacancy, stages, context),
});
