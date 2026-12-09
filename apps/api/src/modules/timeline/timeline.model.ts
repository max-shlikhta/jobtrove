import {
  type CreationOptional,
  DataTypes,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../database/sequelize.js';

// created and stage are written by the system; the rest the person adds.
export const EVENT_TYPES = [
  'created',
  'stage',
  'applied',
  'interview',
  'message',
  'task',
  'offer',
  'rejection',
  'other',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export const USER_EVENT_TYPES = [
  'applied',
  'interview',
  'message',
  'task',
  'offer',
  'rejection',
  'other',
] as const satisfies EventType[];

export class VacancyEvent extends Model<
  InferAttributes<VacancyEvent>,
  InferCreationAttributes<VacancyEvent>
> {
  declare id: CreationOptional<string>;
  declare userId: string;
  declare vacancyId: string;
  declare type: EventType;
  declare title: string;
  declare details: CreationOptional<string | null>;
  // In the future for something planned (an interview), in the past for what happened.
  declare occurredAt: Date;
  declare durationMinutes: CreationOptional<number | null>;
  declare participants: CreationOptional<string | null>;
  // How it went, 1–5, and what was asked: written after an interview.
  declare rating: CreationOptional<number | null>;
  declare feedback: CreationOptional<string | null>;
  declare stageId: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

VacancyEvent.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    vacancyId: { type: DataTypes.UUID, allowNull: false },
    type: { type: DataTypes.STRING(20), allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    details: { type: DataTypes.TEXT, allowNull: true },
    occurredAt: { type: DataTypes.DATE, allowNull: false },
    durationMinutes: { type: DataTypes.INTEGER, allowNull: true },
    participants: { type: DataTypes.STRING(300), allowNull: true },
    rating: { type: DataTypes.SMALLINT, allowNull: true },
    feedback: { type: DataTypes.TEXT, allowNull: true },
    stageId: { type: DataTypes.UUID, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, modelName: 'VacancyEvent', tableName: 'vacancy_events' },
);
