import type { Request, RequestHandler } from 'express';
import { AppError } from '../../shared/app-error.js';
import { apiTokenService } from '../api-token/api-token.service.js';
import { AGENT_LIMITS, agentRateLimit } from './agent.rate-limit.js';

const BEARER = /^Bearer\s+(\S+)$/i;

// The agent API signs in only with a personal key in the Authorization header, never with the
// session cookie, so a page in the browser cannot call it on the person's behalf.
// challenge: the WWW-Authenticate value; the MCP endpoint points OAuth clients to its metadata.
export const apiTokenAuth =
  (challenge: (req: Request) => string = () => 'Bearer realm="api"'): RequestHandler =>
  async (req, res, next) => {
    const token = BEARER.exec(req.get('authorization') ?? '')?.[1];
    const subject = req.ip ?? 'unknown';
    // An address that keeps sending wrong keys is stopped before the key is even looked up.
    agentRateLimit.check(AGENT_LIMITS.badKey, subject);
    const auth = token ? await apiTokenService.authenticate(token) : undefined;

    if (!auth) {
      agentRateLimit.record(AGENT_LIMITS.badKey, subject);
      res.set('www-authenticate', challenge(req));
      throw new AppError(
        'UNAUTHORIZED',
        token
          ? 'The key is wrong or was revoked'
          : 'Send the key from Profile > Integrations as "Authorization: Bearer <key>"',
      );
    }

    agentRateLimit.hit(AGENT_LIMITS.request, auth.token.id);
    res.locals.user = auth.user;
    res.locals.apiToken = auth.token;
    next();
  };

export const requireApiToken = apiTokenAuth();
