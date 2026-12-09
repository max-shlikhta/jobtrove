import { AppError } from '../../shared/app-error.js';
import type { AgentLimit } from './agent.types.js';

const MINUTE_MS = 60 * 1000;

// Plain requests, requests that open an outside page, and wrong keys from one address.
export const AGENT_LIMITS = {
  request: { name: 'request', max: 120, windowMs: MINUTE_MS },
  fetch: { name: 'fetch', max: 20, windowMs: MINUTE_MS },
  badKey: { name: 'bad-key', max: 30, windowMs: 15 * MINUTE_MS },
} satisfies Record<string, AgentLimit>;

const hits = new Map<string, number[]>();
let lastSweepAt = 0;

const sweep = (now: number) => {
  if (now - lastSweepAt < 15 * MINUTE_MS) {
    return;
  }

  lastSweepAt = now;

  for (const [key, times] of hits) {
    if (times.every((time) => now - time >= 15 * MINUTE_MS)) {
      hits.delete(key);
    }
  }
};

const recentHits = (limit: AgentLimit, subject: string, now: number) =>
  (hits.get(`${limit.name}:${subject}`) ?? []).filter((time) => now - time < limit.windowMs);

// Counts in memory: one API process serves the app, and a restart only forgives a little.
export const agentRateLimit = {
  // Refuses once the limit is reached, without counting this request.
  check: (limit: AgentLimit, subject: string) => {
    const now = Date.now();
    sweep(now);
    const recent = recentHits(limit, subject, now);

    if (recent.length >= limit.max) {
      const retryAfter = Math.ceil(((recent[0] ?? now) + limit.windowMs - now) / 1000);
      throw new AppError(
        'TOO_MANY_REQUESTS',
        `Too many requests: try again in ${String(retryAfter)} s`,
      );
    }
  },

  record: (limit: AgentLimit, subject: string) => {
    const now = Date.now();
    hits.set(`${limit.name}:${subject}`, [...recentHits(limit, subject, now), now]);
  },

  hit: (limit: AgentLimit, subject: string) => {
    agentRateLimit.check(limit, subject);
    agentRateLimit.record(limit, subject);
  },

  clear: () => {
    hits.clear();
  },
};
