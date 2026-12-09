import type { ApiToken } from './api-token.model.js';
import type { User } from '../auth/user.model.js';

export type ApiTokenDto = {
  id: string;
  name: string;
  hint: string;
  lastUsedAt: Date | null;
  // Made by an app connected through OAuth (an MCP connector), not by the person.
  viaOAuth: boolean;
  createdAt: Date;
};

// A key just made: the only time its full text is given out.
export type CreatedApiTokenDto = ApiTokenDto & { token: string };

export type ApiTokenAuth = { token: ApiToken; user: User };
