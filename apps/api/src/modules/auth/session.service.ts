import { Op, type Transaction } from 'sequelize';
import { env } from '../../config/env.js';
import { randomToken, sha256 } from '../../shared/security/secret-box.js';
import { Session } from './session.model.js';
import type { User } from './user.model.js';
import { userRepository } from './user.repository.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// A session in use is extended at most this often, so not every request writes to the table.
const RENEW_AFTER_MS = 60 * 60 * 1000;

export const SESSION_TTL_MS = env.SESSION_TTL_DAYS * DAY_MS;

export type ClientInfo = {
  userAgent?: string | undefined;
  ip?: string | undefined;
};

export const sessionService = {
  create: async (user: User, client: ClientInfo, transaction?: Transaction) => {
    const token = randomToken();
    const session = await Session.create(
      {
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
        userAgent: client.userAgent?.slice(0, 512) ?? null,
        ip: client.ip?.slice(0, 64) ?? null,
      },
      { transaction },
    );

    return { token, session };
  },

  authenticate: async (token: string | undefined) => {
    if (!token) {
      return undefined;
    }

    const session = await Session.findOne({ where: { tokenHash: sha256(token) } });

    if (!session) {
      return undefined;
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await session.destroy();
      return undefined;
    }

    const user = await userRepository.findById(session.userId);

    if (!user?.isActive) {
      return undefined;
    }

    const renewed = Date.now() - session.lastSeenAt.getTime() > RENEW_AFTER_MS;

    if (renewed) {
      await session.update({
        lastSeenAt: new Date(),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      });
    }

    return { session, user, renewed };
  },

  end: (session: Session) => session.destroy(),

  endAllFor: (userId: string, transaction?: Transaction) =>
    Session.destroy({ where: { userId }, transaction }),

  purgeExpired: () => Session.destroy({ where: { expiresAt: { [Op.lte]: new Date() } } }),
};
