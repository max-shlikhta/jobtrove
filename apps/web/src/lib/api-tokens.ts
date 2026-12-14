import type { ApiToken } from './types';

// The lifetimes a personal key can be made with, in minutes (the API takes only these).
export const KEY_LIFETIMES = [30, 60, 180, 480] as const;
export const DEFAULT_KEY_LIFETIME = 60;

// A connector's key never ends; a personal key works until its expiresAt.
export const isLiveToken = (token: ApiToken, now = Date.now()) =>
  token.expiresAt === null || Date.parse(token.expiresAt) > now;

// Ended keys stay listed for a day, but an agent is connected only through a working one.
export const liveTokenCount = (agents: ApiToken[] | undefined) =>
  agents?.filter((token) => isLiveToken(token)).length ?? 0;
