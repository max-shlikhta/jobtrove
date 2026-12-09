import type { Transaction } from 'sequelize';
import { AppError } from '../../shared/app-error.js';
import { translate } from '../../shared/i18n.js';
import { Stage, type StageKind } from './stage.model.js';

// Every new account starts with these; the first is where new vacancies land. Their names come
// from the person's language (/locales, "stages") until renamed.
export const DEFAULT_STAGES: { key: string; kind: StageKind }[] = [
  { key: 'saved', kind: 'open' },
  { key: 'applied', kind: 'open' },
  { key: 'screening', kind: 'open' },
  { key: 'technical', kind: 'open' },
  { key: 'test_task', kind: 'open' },
  { key: 'final', kind: 'open' },
  { key: 'offer', kind: 'offer' },
  { key: 'rejected', kind: 'rejected' },
  { key: 'archived', kind: 'archived' },
];

// null puts the default name back.
export type StageUpdate = { name?: string | null | undefined };

// The name a person sees: their own, or the default one of the key in their language.
export const stageName = (stage: Pick<Stage, 'key' | 'name'>, locale: string | null | undefined) =>
  stage.name ?? translate(locale, `stages.${stage.key}`);

export const stageService = {
  createDefaults: (userId: string, transaction?: Transaction) =>
    Stage.bulkCreate(
      DEFAULT_STAGES.map((stage, index) => ({ ...stage, userId, position: index })),
      { transaction },
    ),

  list: (userId: string) => Stage.findAll({ where: { userId }, order: [['position', 'ASC']] }),

  get: async (userId: string, id: string, transaction?: Transaction) => {
    const stage = await Stage.findOne({ where: { userId, id }, transaction });

    if (!stage) {
      throw new AppError('NOT_FOUND', 'Stage not found');
    }

    return stage;
  },

  findByKey: (userId: string, key: string, transaction?: Transaction) =>
    Stage.findOne({ where: { userId, key }, transaction }),

  first: async (userId: string, transaction?: Transaction) => {
    const stage = await Stage.findOne({
      where: { userId },
      order: [['position', 'ASC']],
      transaction,
    });

    if (!stage) {
      throw new AppError('CONFLICT', 'The account has no stages');
    }

    return stage;
  },

  rename: async (userId: string, id: string, update: StageUpdate) => {
    const stage = await stageService.get(userId, id);
    return stage.update(update);
  },
};

export const toStageDto = (stage: Stage, locale: string | null | undefined) => ({
  id: stage.id,
  key: stage.key,
  name: stageName(stage, locale),
  renamed: stage.name !== null,
  kind: stage.kind,
  position: stage.position,
});
