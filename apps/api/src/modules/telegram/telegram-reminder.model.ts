import { DataTypes, type InferAttributes, type InferCreationAttributes, Model } from 'sequelize';
import { sequelize } from '../../database/sequelize.js';

// A reminder that went out, by its key (the item and its time, or the day of a digest).
export class TelegramReminder extends Model<
  InferAttributes<TelegramReminder>,
  InferCreationAttributes<TelegramReminder>
> {
  declare userId: string;
  declare key: string;
  declare sentAt: Date;
}

TelegramReminder.init(
  {
    userId: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
    key: { type: DataTypes.STRING(200), allowNull: false, primaryKey: true },
    sentAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'TelegramReminder', tableName: 'telegram_reminders', timestamps: false },
);
