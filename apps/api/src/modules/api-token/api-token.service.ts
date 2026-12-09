import { AppError } from '../../shared/app-error.js';
import { randomToken, sha256 } from '../../shared/security/secret-box.js';
import { userRepository } from '../auth/user.repository.js';
import { ApiToken } from './api-token.model.js';
import type { ApiTokenAuth, ApiTokenDto, CreatedApiTokenDto } from './api-token.types.js';

// The prefix tells a person (and secret scanners) what the key is for.
export const API_TOKEN_PREFIX = 'ofl_';
const MAX_TOKENS = 10;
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
  createdAt: token.createdAt,
});

export const apiTokenService = {
  list: (userId: string) => ApiToken.findAll({ where: { userId }, order: [['createdAt', 'DESC']] }),

  create: async (userId: string, name: string): Promise<CreatedApiTokenDto> => {
    if ((await ApiToken.count({ where: { userId } })) >= MAX_TOKENS) {
      throw new AppError('CONFLICT', `At most ${String(MAX_TOKENS)} keys: revoke one first`);
    }

    const token = `${API_TOKEN_PREFIX}${randomToken()}`;
    const row = await ApiToken.create({
      userId,
      name,
      tokenHash: sha256(token),
      tokenHint: token.slice(-4),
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

  authenticate: async (token: string): Promise<ApiTokenAuth | undefined> => {
    if (!token.startsWith(API_TOKEN_PREFIX)) {
      return undefined;
    }

    const row = await ApiToken.findOne({ where: { tokenHash: sha256(token) } });

    if (!row) {
      return undefined;
    }

    const user = await userRepository.findById(row.userId);

    if (!user?.isActive) {
      return undefined;
    }

    if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > TOUCH_AFTER_MS) {
      await row.update({ lastUsedAt: new Date() });
    }

    return { token: row, user };
  },
};
