import type { Request, RequestHandler, Response } from 'express';
import { AppError } from '../../shared/app-error.js';
import { apiTokenService } from '../api-token/api-token.service.js';
import type { ApiToken } from '../api-token/api-token.model.js';
import { AGENT_LIMITS, agentRateLimit } from './agent.rate-limit.js';

const BEARER = /^Bearer\s+(\S+)$/i;

// A file goes as base64 inside JSON (at most 8 MB, so about 11 MB of text). Read only once the
// key is checked, so no one without a key can make the server parse that much.
export const AGENT_BODY_LIMIT = '12mb';

type Options = {
  // The WWW-Authenticate value; the MCP endpoint points OAuth clients to its metadata.
  challenge?: (req: Request) => string;
  // The REST API is for personal keys only: a connector's key works on the MCP endpoint.
  personalOnly?: boolean;
};

// A personal key lives for one sitting; every answer says how long it has left, so the agent
// can warn the person before it stops working.
const announceExpiry = (res: Response, token: ApiToken) => {
  if (!token.expiresAt) {
    return;
  }

  res.set('x-key-expires-at', token.expiresAt.toISOString());
  res.set(
    'x-key-expires-in',
    String(Math.max(0, Math.floor((token.expiresAt.getTime() - Date.now()) / 1000))),
  );
};

// The agent API signs in only with a key in the Authorization header, never with the session
// cookie, so a page in the browser cannot call it on the person's behalf.
export const apiTokenAuth =
  ({
    challenge = () => 'Bearer realm="api"',
    personalOnly = false,
  }: Options = {}): RequestHandler =>
  async (req, res, next) => {
    const token = BEARER.exec(req.get('authorization') ?? '')?.[1];
    const subject = req.ip ?? 'unknown';
    // An address that keeps sending wrong keys is stopped before the key is even looked up.
    agentRateLimit.check(AGENT_LIMITS.badKey, subject);
    const result = token ? await apiTokenService.check(token) : undefined;

    if (!result?.ok) {
      res.set('www-authenticate', challenge(req));

      if (result?.reason === 'expired') {
        throw new AppError(
          'UNAUTHORIZED',
          `The key expired at ${result.expiresAt.toISOString()}. Ask the person to create a new key in Profile > AI integrations and give it to you`,
          [{ path: 'key', message: 'expired' }],
        );
      }

      agentRateLimit.record(AGENT_LIMITS.badKey, subject);
      throw new AppError(
        'UNAUTHORIZED',
        token
          ? 'The key is wrong or was revoked'
          : 'Send the key from Profile > AI integrations as "Authorization: Bearer <key>"',
      );
    }

    const { auth } = result;

    if (personalOnly && auth.token.oauthClientId !== null) {
      res.set('www-authenticate', challenge(req));
      throw new AppError(
        'UNAUTHORIZED',
        "This is a connector's key: it works only on the MCP endpoint /api/v1/mcp",
      );
    }

    agentRateLimit.hit(AGENT_LIMITS.request, auth.token.id);
    announceExpiry(res, auth.token);
    res.locals.user = auth.user;
    res.locals.apiToken = auth.token;
    next();
  };

export const requireApiToken = apiTokenAuth({ personalOnly: true });
