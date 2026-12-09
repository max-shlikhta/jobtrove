import { type CreationAttributes, col, fn, type Transaction, where } from 'sequelize';
import { UserIdentity } from './user-identity.model.js';
import { User } from './user.model.js';

export const userRepository = {
  findById: (id: string) => User.findByPk(id),

  // The language a person's texts are written in (null: not chosen yet).
  localeOf: async (id: string, transaction?: Transaction) =>
    (await User.findByPk(id, { attributes: ['locale'], transaction }))?.locale ?? null,

  findByEmail: (email: string) =>
    User.findOne({ where: where(fn('lower', col('email')), email.toLowerCase()) }),

  // The only account, when there is exactly one: whose inbox files are when nobody is named.
  findSole: async () => {
    const users = await User.findAll({ where: { isActive: true }, limit: 2 });
    return users.length === 1 ? users[0] : undefined;
  },

  create: (values: CreationAttributes<User>, transaction?: Transaction) =>
    User.create(values, { transaction }),

  update: (user: User, values: Partial<CreationAttributes<User>>, transaction?: Transaction) =>
    user.update(values, { transaction }),

  findIdentity: (provider: 'google', providerUserId: string) =>
    UserIdentity.findOne({ where: { provider, providerUserId } }),

  createIdentity: (values: CreationAttributes<UserIdentity>, transaction?: Transaction) =>
    UserIdentity.create(values, { transaction }),

  hasIdentity: async (userId: string, provider: 'google') =>
    (await UserIdentity.count({ where: { userId, provider } })) > 0,
};
