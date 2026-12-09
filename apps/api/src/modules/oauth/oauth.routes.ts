import { authorizationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/authorize.js';
import { clientRegistrationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/register.js';
import { tokenHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/token.js';
import { type Request, type Response, Router } from 'express';
import { AppError } from '../../shared/app-error.js';
import { appUrlFor } from '../../shared/http/app-url.js';
import { PRODUCT_NAME } from '../../shared/product.js';
import { getUser } from '../auth/auth.middleware.js';
import { oauthProvider } from './oauth.provider.js';
import { oauthStore } from './oauth.store.js';
import type { ConsentDto, PendingAuthorization } from './oauth.types.js';

export const MCP_PATH = '/api/v1/mcp';
const OAUTH_PATH = '/api/v1/oauth';
const RESOURCE_METADATA_PATH = `/.well-known/oauth-protected-resource${MCP_PATH}`;

export const resourceMetadataUrl = (req: Request) => `${appUrlFor(req)}${RESOURCE_METADATA_PATH}`;

const authorizationServerMetadata = (req: Request) => {
  const origin = appUrlFor(req);
  return {
    issuer: origin,
    authorization_endpoint: `${origin}${OAUTH_PATH}/authorize`,
    token_endpoint: `${origin}${OAUTH_PATH}/token`,
    registration_endpoint: `${origin}${OAUTH_PATH}/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
    service_documentation: `${origin}/help#agents`,
  };
};

const protectedResourceMetadata = (req: Request) => {
  const origin = appUrlFor(req);
  return {
    resource: `${origin}${MCP_PATH}`,
    authorization_servers: [origin],
    bearer_methods_supported: ['header'],
    resource_name: PRODUCT_NAME,
  };
};

// Discovery (RFC 8414, RFC 9728): how an MCP client learns where to sign the person in. Clients
// ask at the root and at the resource's own path, so both answer.
export const wellKnownRouter = Router();

wellKnownRouter.get(
  ['/oauth-authorization-server', '/oauth-authorization-server/*rest', '/openid-configuration'],
  (req: Request, res: Response) => {
    res.set('access-control-allow-origin', '*').json(authorizationServerMetadata(req));
  },
);

wellKnownRouter.get(
  ['/oauth-protected-resource', '/oauth-protected-resource/*rest'],
  (req: Request, res: Response) => {
    res.set('access-control-allow-origin', '*').json(protectedResourceMetadata(req));
  },
);

// The OAuth endpoints themselves; the SDK's handlers check clients, redirect addresses and PKCE.
export const oauthRouter = Router();

oauthRouter.use(
  '/register',
  clientRegistrationHandler({ clientsStore: oauthProvider.clientsStore }),
);
oauthRouter.use('/authorize', authorizationHandler({ provider: oauthProvider }));
oauthRouter.use('/token', tokenHandler({ provider: oauthProvider }));

// The consent page of the web app reads and answers a pending sign-in with the person's session.
const pendingOf = (req: Request) => {
  const id = String(req.params.requestId ?? '');
  const request = oauthStore.getPending(id);

  if (!request) {
    throw new AppError('NOT_FOUND', 'The connection request expired: start again in the app');
  }

  return { id, request };
};

const redirectWith = (request: PendingAuthorization, params: Record<string, string>) => {
  const url = new URL(request.redirectUri);

  for (const [key, value] of Object.entries({
    ...params,
    ...(request.state !== undefined && { state: request.state }),
  })) {
    url.searchParams.set(key, value);
  }

  return url.href;
};

export const consentRouter = Router();

consentRouter.get('/:requestId', (req: Request, res: Response) => {
  const { request } = pendingOf(req);
  const data: ConsentDto = {
    clientName: request.clientName,
    redirectHost: new URL(request.redirectUri).host,
  };
  res.json({ data });
});

consentRouter.post('/:requestId/approve', (req: Request, res: Response) => {
  const { id } = pendingOf(req);
  const request = oauthStore.takePending(id);

  if (!request) {
    throw new AppError('NOT_FOUND', 'The connection request expired: start again in the app');
  }

  const code = oauthStore.addCode({
    clientId: request.clientId,
    userId: getUser(res).id,
    redirectUri: request.redirectUri,
    codeChallenge: request.codeChallenge,
  });
  res.json({ data: { redirectUrl: redirectWith(request, { code }) } });
});

consentRouter.post('/:requestId/deny', (req: Request, res: Response) => {
  const { id, request } = pendingOf(req);
  oauthStore.takePending(id);
  res.json({ data: { redirectUrl: redirectWith(request, { error: 'access_denied' }) } });
});
