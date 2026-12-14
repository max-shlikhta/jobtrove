import type { ApiToken } from './api-token.model.js';
import type { User } from '../auth/user.model.js';

export type ApiTokenDto = {
  id: string;
  name: string;
  hint: string;
  lastUsedAt: Date | null;
  // Made by an app connected through OAuth (an MCP connector), not by the person.
  viaOAuth: boolean;
  // When the key stops working; null for a connector's key, which has no end.
  expiresAt: Date | null;
  createdAt: Date;
};

// A key just made: the only time its full text is given out.
export type CreatedApiTokenDto = ApiTokenDto & { token: string };

export type ApiTokenAuth = { token: ApiToken; user: User };

// Why a key was refused: unknown (wrong or revoked) or past its end.
export type ApiTokenCheck =
  | { ok: true; auth: ApiTokenAuth }
  | { ok: false; reason: 'unknown' }
  | { ok: false; reason: 'expired'; expiresAt: Date };
