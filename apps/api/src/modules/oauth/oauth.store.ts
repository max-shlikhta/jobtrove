import { randomToken } from '../../shared/security/secret-box.js';
import type { IssuedCode, PendingAuthorization } from './oauth.types.js';

const TTL_MS = 10 * 60 * 1000;

// Pending sign-ins and their codes live for minutes, so memory is enough: a restart only makes
// the person press «Підключити» in their app again.
const pending = new Map<string, PendingAuthorization>();
const codes = new Map<string, IssuedCode>();

const sweep = () => {
  const now = Date.now();

  for (const map of [pending, codes]) {
    for (const [key, value] of map) {
      if (value.expiresAt <= now) {
        map.delete(key);
      }
    }
  }
};

const fresh = <T extends { expiresAt: number }>(value: T | undefined) =>
  value && value.expiresAt > Date.now() ? value : undefined;

export const oauthStore = {
  addPending: (request: Omit<PendingAuthorization, 'expiresAt'>) => {
    sweep();
    const id = randomToken(24);
    pending.set(id, { ...request, expiresAt: Date.now() + TTL_MS });
    return id;
  },

  getPending: (id: string) => fresh(pending.get(id)),

  takePending: (id: string) => {
    const request = fresh(pending.get(id));
    pending.delete(id);
    return request;
  },

  addCode: (code: Omit<IssuedCode, 'expiresAt'>) => {
    sweep();
    const value = randomToken();
    codes.set(value, { ...code, expiresAt: Date.now() + TTL_MS });
    return value;
  },

  peekCode: (code: string) => fresh(codes.get(code)),

  // A code works once: taken out as it is traded.
  takeCode: (code: string) => {
    const issued = fresh(codes.get(code));
    codes.delete(code);
    return issued;
  },

  clear: () => {
    pending.clear();
    codes.clear();
  },
};
