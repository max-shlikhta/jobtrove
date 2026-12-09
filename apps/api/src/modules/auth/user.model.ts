import {
  type CreationOptional,
  DataTypes,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../../database/sequelize.js';

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<string>;
  declare email: string;
  declare passwordHash: CreationOptional<string | null>;
  declare name: CreationOptional<string | null>;
  // Taken from Google on every sign-in through it.
  declare avatarUrl: CreationOptional<string | null>;
  // What they look for, shown under the name ("Frontend, remote").
  declare headline: CreationOptional<string | null>;
  declare weeklyGoal: CreationOptional<number>;
  // The language of the app and of what it sends (a file in /locales); null until chosen.
  declare locale: CreationOptional<string | null>;
  declare isActive: CreationOptional<boolean>;
  declare lastLoginAt: CreationOptional<Date | null>;
  // The private calendar feed (ICS): the token's SHA-256 to find the account, and the token
  // encrypted so the same link can be shown again.
  declare calendarTokenHash: CreationOptional<string | null>;
  declare calendarTokenEncrypted: CreationOptional<string | null>;
  // Two-factor sign-in: the authenticator secret (encrypted; set while it is being turned on),
  // when it was turned on, and the step of the last code used.
  declare totpSecretEncrypted: CreationOptional<string | null>;
  declare totpEnabledAt: CreationOptional<Date | null>;
  declare totpLastStep: CreationOptional<number | null>;
  // Reminders through the person's own Telegram bot (modules/telegram).
  declare telegramTokenEncrypted: CreationOptional<string | null>;
  declare telegramBot: CreationOptional<string | null>;
  declare telegramChatId: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

User.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    email: { type: DataTypes.STRING(254), allowNull: false },
    passwordHash: { type: DataTypes.STRING(255), allowNull: true },
    name: { type: DataTypes.STRING(120), allowNull: true },
    avatarUrl: { type: DataTypes.STRING(1024), allowNull: true },
    headline: { type: DataTypes.STRING(160), allowNull: true },
    weeklyGoal: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 10 },
    locale: { type: DataTypes.STRING(16), allowNull: true },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    lastLoginAt: { type: DataTypes.DATE, allowNull: true },
    totpSecretEncrypted: { type: DataTypes.TEXT, allowNull: true },
    totpEnabledAt: { type: DataTypes.DATE, allowNull: true },
    // A 30-second step since 1970 fits an integer for about two thousand years.
    totpLastStep: { type: DataTypes.INTEGER, allowNull: true },
    telegramTokenEncrypted: { type: DataTypes.TEXT, allowNull: true },
    telegramBot: { type: DataTypes.STRING(64), allowNull: true },
    telegramChatId: { type: DataTypes.STRING(32), allowNull: true },
    calendarTokenHash: { type: DataTypes.CHAR(64), allowNull: true },
    calendarTokenEncrypted: { type: DataTypes.TEXT, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, modelName: 'User', tableName: 'users' },
);
