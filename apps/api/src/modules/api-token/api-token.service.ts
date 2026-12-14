import { Op } from 'sequelize';
import { AppError } from '../../shared/app-error.js';
import { randomToken, sha256 } from '../../shared/security/secret-box.js';
import { userRepository } from '../auth/user.repository.js';
import { ApiToken } from './api-token.model.js';
import type {
  ApiTokenAuth,
  ApiTokenCheck,
  ApiTokenDto,
  CreatedApiTokenDto,
} from './api-token.types.js';

// The prefix tells a person (and secret scanners) what the key is for.
export const API_TOKEN_PREFIX = 'ofl_';
const MAX_TOKENS = 10;
// How long a key made for an outside agent lives, in minutes: one sitting, not for good.
export const KEY_LIFETIMES = [30, 60, 180, 480] as const;
export const DEFAULT_KEY_LIFETIME = 60;
// Expired keys stay listed (marked as ended) for a day, then go.
const KEEP_EXPIRED_MS = 24 * 60 * 60 * 1000;
// Each app connected through OAuth keeps its newest keys (a phone and a computer), no more.
const MAX_PER_APP = 3;
// The last use is written at most this often, so not every request writes to the table.
const TOUCH_AFTER_MS = 60 * 1000;

export const toApiTokenDto = (token: ApiToken): ApiTokenDto => ({
  id: token.id,
  name: token.name,
  hint: token.tokenHint,
  lastUsedAt: token.lastUsedAt,
  viaOAuth: token.oauthClientId !== null,
  expiresAt: token.expiresAt,
  createdAt: token.createdAt,
});

const removeLongExpired = (userId: string) =>
  ApiToken.destroy({
    where: { userId, expiresAt: { [Op.lt]: new Date(Date.now() - KEEP_EXPIRED_MS) } },
  });

export const apiTokenService = {
  list: async (userId: string) => {
    await removeLongExpired(userId);
    return ApiToken.findAll({ where: { userId }, order: [['createdAt', 'DESC']] });
  },

  create: async (
    userId: string,
    name: string,
    lifetimeMinutes: number = DEFAULT_KEY_LIFETIME,
  ): Promise<CreatedApiTokenDto> => {
    await removeLongExpired(userId);
    const live = await ApiToken.count({
      where: {
        userId,
        [Op.or]: [{ expiresAt: null }, { expiresAt: { [Op.gt]: new Date() } }],
      },
    });

    if (live >= MAX_TOKENS) {
      throw new AppError('CONFLICT', `At most ${String(MAX_TOKENS)} keys: revoke one first`);
    }

    const token = `${API_TOKEN_PREFIX}${randomToken()}`;
    const row = await ApiToken.create({
      userId,
      name,
      tokenHash: sha256(token),
      tokenHint: token.slice(-4),
      expiresAt: new Date(Date.now() + lifetimeMinutes * 60 * 1000),
    });

    return { ...toApiTokenDto(row), token };
  },

  // The key an app gets when the person allows it on the consent page.
  issueForClient: async (userId: string, clientId: string, name: string) => {
    const token = `${API_TOKEN_PREFIX}${randomToken()}`;
    await ApiToken.create({
      userId,
      name,
      tokenHash: sha256(token),
      tokenHint: token.slice(-4),
      oauthClientId: clientId,
    });
    const older = await ApiToken.findAll({
      where: { userId, oauthClientId: clientId },
      order: [['createdAt', 'DESC']],
      offset: MAX_PER_APP,
    });
    await Promise.all(older.map((row) => row.destroy()));
    return { token };
  },

  revoke: async (userId: string, id: string) => {
    const deleted = await ApiToken.destroy({ where: { userId, id } });

    if (deleted === 0) {
      throw new AppError('NOT_FOUND', 'Key not found');
    }
  },

  check: async (token: string, now = new Date()): Promise<ApiTokenCheck> => {
    if (!token.startsWith(API_TOKEN_PREFIX)) {
      return { ok: false, reason: 'unknown' };
    }

    const row = await ApiToken.findOne({ where: { tokenHash: sha256(token) } });

    if (!row) {
      return { ok: false, reason: 'unknown' };
    }

    const user = await userRepository.findById(row.userId);

    if (!user?.isActive) {
      return { ok: false, reason: 'unknown' };
    }

    if (row.expiresAt && row.expiresAt <= now) {
      return { ok: false, reason: 'expired', expiresAt: row.expiresAt };
    }

    if (!row.lastUsedAt || now.getTime() - row.lastUsedAt.getTime() > TOUCH_AFTER_MS) {
      await row.update({ lastUsedAt: now });
    }

    return { ok: true, auth: { token: row, user } };
  },

  authenticate: async (token: string): Promise<ApiTokenAuth | undefined> => {
    const result = await apiTokenService.check(token);
    return result.ok ? result.auth : undefined;
  },
};
