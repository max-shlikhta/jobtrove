import {
  type CreationOptional,
  DataTypes,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../database/sequelize.js';

// open: still in progress; offer, rejected and archived end a process and are counted apart.
export const STAGE_KINDS = ['open', 'offer', 'rejected', 'archived'] as const;
export type StageKind = (typeof STAGE_KINDS)[number];

export class Stage extends Model<InferAttributes<Stage>, InferCreationAttributes<Stage>> {
  declare id: CreationOptional<string>;
  declare userId: string;
  // Stable name for code and inbox files ("saved", "technical"); the user renames `name` freely.
  // Null until renamed: the default name of the key in the person's language (stageName).
  declare key: string;
  declare name: CreationOptional<string | null>;
  declare kind: StageKind;
  declare position: number;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Stage.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    key: { type: DataTypes.STRING(40), allowNull: false },
    name: { type: DataTypes.STRING(60), allowNull: true },
    kind: { type: DataTypes.STRING(16), allowNull: false },
    position: { type: DataTypes.INTEGER, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, modelName: 'Stage', tableName: 'stages' },
);
