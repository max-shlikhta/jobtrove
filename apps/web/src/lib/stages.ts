import type { Stage, StageTone } from './types';

// The colour family of each default stage (globals.css: [data-stage]); a renamed or added stage
// takes the colour of its kind or of its place in the funnel.
const BY_KEY: Record<string, StageTone> = {
  saved: 'saved',
  applied: 'applied',
  screening: 'screening',
  technical: 'technical',
  test_task: 'test',
  final: 'final',
  offer: 'offer',
  rejected: 'rejected',
  archived: 'archived',
};

const BY_POSITION: StageTone[] = ['saved', 'applied', 'screening', 'technical', 'test', 'final'];

export const stageTone = (
  stage: Pick<Stage, 'key' | 'kind' | 'position'> | undefined,
): StageTone => {
  if (!stage) {
    return 'saved';
  }

  if (stage.kind === 'offer' || stage.kind === 'rejected' || stage.kind === 'archived') {
    return stage.kind;
  }

  return BY_KEY[stage.key] ?? BY_POSITION[stage.position % BY_POSITION.length] ?? 'saved';
};

export const isProgressStage = (stage: Pick<Stage, 'kind'>) =>
  stage.kind === 'open' || stage.kind === 'offer';

export const isClosedStage = (stage: Pick<Stage, 'kind'> | undefined) =>
  stage?.kind === 'rejected' || stage?.kind === 'archived';
