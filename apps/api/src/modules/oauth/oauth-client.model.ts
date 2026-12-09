import {
  type CreationOptional,
  DataTypes,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../database/sequelize.js';

// An app that registered itself for OAuth (RFC 7591): its id, its secret when it is a
// confidential client, and what it said about itself (name, redirect addresses).
export class OAuthClient extends Model<
  InferAttributes<OAuthClient>,
  InferCreationAttributes<OAuthClient>
> {
  declare id: string;
  declare clientSecret: string | null;
  declare metadata: Record<string, unknown>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

OAuthClient.init(
  {
    id: { type: DataTypes.STRING(64), primaryKey: true },
    clientSecret: { type: DataTypes.STRING(128), allowNull: true },
    metadata: { type: DataTypes.JSONB, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, modelName: 'OAuthClient', tableName: 'oauth_clients' },
);
