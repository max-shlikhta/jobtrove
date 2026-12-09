import {
  type CreationOptional,
  DataTypes,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../database/sequelize.js';

// What was sent for a vacancy (a CV, a cover letter), kept with the day it went out.
export class VacancyFile extends Model<
  InferAttributes<VacancyFile>,
  InferCreationAttributes<VacancyFile>
> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare vacancyId: string;
  declare name: string;
  declare contentType: string;
  declare size: number;
  declare content: Buffer;
  declare sentAt: CreationOptional<Date>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

VacancyFile.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    vacancyId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    contentType: { type: DataTypes.STRING(120), allowNull: false },
    size: { type: DataTypes.INTEGER, allowNull: false },
    content: { type: DataTypes.BLOB, allowNull: false },
    sentAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, modelName: 'VacancyFile', tableName: 'vacancy_files' },
);

// Lists never load the bytes.
export const FILE_LIST_ATTRIBUTES = [
  'id',
  'vacancyId',
  'name',
  'contentType',
  'size',
  'sentAt',
  'createdAt',
] as const;
