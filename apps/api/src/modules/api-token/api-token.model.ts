import {
  type CreationOptional,
  DataTypes,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../database/sequelize.js';

// A key an AI agent uses: made by the person for an outside agent (the agent API, short-lived), or
// given to an MCP connector through OAuth (no end).
export class ApiToken extends Model<InferAttributes<ApiToken>, InferCreationAttributes<ApiToken>> {
  declare id: CreationOptional<string>;
  declare userId: string;
  // What the person called it ("Claude", "ChatGPT"), to know which one to revoke.
  declare name: string;
  // Only the SHA-256 of the key is kept: the key itself is shown once, when it is made.
  declare tokenHash: string;
  // The key's last characters, so two keys can be told apart in the list.
  declare tokenHint: string;
  declare lastUsedAt: CreationOptional<Date | null>;
  // The app that got this key through OAuth (an MCP connector); null for a key the person made.
  declare oauthClientId: CreationOptional<string | null>;
  // When a key made for an outside agent stops working; null for a connector's key (no end).
  declare expiresAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

ApiToken.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    userId: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING(60), allowNull: false },
    tokenHash: { type: DataTypes.CHAR(64), allowNull: false },
    tokenHint: { type: DataTypes.STRING(8), allowNull: false },
    lastUsedAt: { type: DataTypes.DATE, allowNull: true },
    oauthClientId: { type: DataTypes.STRING(64), allowNull: true },
    expiresAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, modelName: 'ApiToken', tableName: 'api_tokens' },
);
