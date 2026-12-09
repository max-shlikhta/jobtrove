import {
  type CreationOptional,
  DataTypes,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
  type NonAttribute,
} from 'sequelize';
import type { PrepItem } from './vacancy.prep.types.js';
import { sequelize } from '../../database/sequelize.js';
import type { Company } from '../company/company.model.js';

export const WORK_FORMATS = ['remote', 'hybrid', 'office'] as const;
export type WorkFormat = (typeof WORK_FORMATS)[number];
export const SALARY_PERIODS = ['month', 'year', 'hour'] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];
// Who put it here: the person, a file in the inbox folder (Claude, a script), or an AI agent
// through the agent API with the person's key.
export type AddedBy = 'user' | 'inbox' | 'api';

const jsonList = () => ({
  type: DataTypes.JSONB,
  allowNull: false,
  defaultValue: [],
});

export class Vacancy extends Model<InferAttributes<Vacancy>, InferCreationAttributes<Vacancy>> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare companyId: string;
  declare stageId: string;
  declare title: string;
  declare url: CreationOptional<string | null>;
  declare source: CreationOptional<string | null>;
  declare location: CreationOptional<string | null>;
  declare workFormat: CreationOptional<WorkFormat | null>;
  declare employment: CreationOptional<string | null>;
  declare seniority: CreationOptional<string | null>;
  declare salaryMin: CreationOptional<number | null>;
  declare salaryMax: CreationOptional<number | null>;
  declare salaryCurrency: CreationOptional<string | null>;
  declare salaryPeriod: CreationOptional<SalaryPeriod | null>;
  declare description: CreationOptional<string | null>;
  declare requirements: CreationOptional<string[]>;
  declare benefits: CreationOptional<string[]>;
  declare stack: CreationOptional<string[]>;
  declare prep: CreationOptional<PrepItem[]>;
  declare nextStep: CreationOptional<string | null>;
  declare nextStepAt: CreationOptional<Date | null>;
  declare appliedAt: CreationOptional<Date | null>;
  declare stageChangedAt: CreationOptional<Date>;
  declare savedAt: CreationOptional<Date>;
  declare priority: CreationOptional<number>;
  declare boardRank: CreationOptional<number | null>;
  declare addedBy: CreationOptional<AddedBy>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare company?: NonAttribute<Company>;
}

Vacancy.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    companyId: { type: DataTypes.UUID, allowNull: false },
    stageId: { type: DataTypes.UUID, allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    url: { type: DataTypes.STRING(2048), allowNull: true },
    source: { type: DataTypes.STRING(40), allowNull: true },
    location: { type: DataTypes.STRING(160), allowNull: true },
    workFormat: { type: DataTypes.STRING(16), allowNull: true },
    employment: { type: DataTypes.STRING(40), allowNull: true },
    seniority: { type: DataTypes.STRING(40), allowNull: true },
    salaryMin: { type: DataTypes.INTEGER, allowNull: true },
    salaryMax: { type: DataTypes.INTEGER, allowNull: true },
    salaryCurrency: { type: DataTypes.CHAR(3), allowNull: true },
    salaryPeriod: { type: DataTypes.STRING(8), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    requirements: jsonList(),
    benefits: jsonList(),
    stack: jsonList(),
    prep: jsonList(),
    nextStep: { type: DataTypes.STRING(200), allowNull: true },
    nextStepAt: { type: DataTypes.DATE, allowNull: true },
    appliedAt: { type: DataTypes.DATE, allowNull: true },
    stageChangedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    savedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    priority: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 0 },
    boardRank: { type: DataTypes.INTEGER, allowNull: true },
    addedBy: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'user' },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, modelName: 'Vacancy', tableName: 'vacancies' },
);
