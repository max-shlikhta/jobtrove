import type { OAuthRegisteredClientsStore } from '@modelcontextprotocol/sdk/server/auth/clients.js';
import {
  InvalidGrantError,
  InvalidTokenError,
  UnsupportedGrantTypeError,
} from '@modelcontextprotocol/sdk/server/auth/errors.js';
import type {
  AuthorizationParams,
  OAuthServerProvider,
} from '@modelcontextprotocol/sdk/server/auth/provider.js';
import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import type {
  OAuthClientInformationFull,
  OAuthTokens,
} from '@modelcontextprotocol/sdk/shared/auth.js';
import type { Request, Response } from 'express';
import { appUrlFor } from '../../shared/http/app-url.js';
import { translate } from '../../shared/i18n.js';
import { userRepository } from '../auth/user.repository.js';
import { apiTokenService } from '../api-token/api-token.service.js';
import { OAuthClient } from './oauth-client.model.js';
import { oauthStore } from './oauth.store.js';

// An app may send a blank name, which reads as no name at all: then it is undefined.
export const clientName = (client: OAuthClientInformationFull) => {
  const name = client.client_name?.trim().slice(0, 60);
  return name !== undefined && name !== '' ? name : undefined;
};

const clientsStore: OAuthRegisteredClientsStore = {
  getClient: async (clientId) => {
    const row = await OAuthClient.findByPk(clientId);
    return row
      ? ({
          ...row.metadata,
          client_id: row.id,
          ...(row.clientSecret && { client_secret: row.clientSecret }),
        } as OAuthClientInformationFull)
      : undefined;
  },

  registerClient: async (client) => {
    const full = client as OAuthClientInformationFull;
    const { client_id: id, client_secret: secret, ...metadata } = full;
    await OAuthClient.create({ id, clientSecret: secret ?? null, metadata });
    return full;
  },
};

// The app's sign-in ends on the consent page of the web app, where the person allows it.
export const oauthProvider: OAuthServerProvider = {
  clientsStore,

  authorize: (client: OAuthClientInformationFull, params: AuthorizationParams, res: Response) => {
    const id = oauthStore.addPending({
      clientId: client.client_id,
      clientName: clientName(client) ?? null,
      redirectUri: params.redirectUri,
      codeChallenge: params.codeChallenge,
      state: params.state,
      resource: params.resource?.href,
    });
    res.redirect(`${appUrlFor(res.req as Request)}/connect?request=${encodeURIComponent(id)}`);
    return Promise.resolve();
  },

  challengeForAuthorizationCode: (client, code) => {
    const issued = oauthStore.peekCode(code);

    if (issued?.clientId !== client.client_id) {
      throw new InvalidGrantError('Invalid authorization code');
    }

    return Promise.resolve(issued.codeChallenge);
  },

  exchangeAuthorizationCode: async (client, code, _verifier, redirectUri): Promise<OAuthTokens> => {
    const issued = oauthStore.takeCode(code);

    if (issued?.clientId !== client.client_id) {
      throw new InvalidGrantError('Invalid authorization code');
    }

    if (redirectUri !== undefined && redirectUri !== issued.redirectUri) {
      throw new InvalidGrantError('redirect_uri does not match the one the code was issued for');
    }

    const { token } = await apiTokenService.issueForClient(
      issued.userId,
      client.client_id,
      clientName(client) ??
        translate(await userRepository.localeOf(issued.userId), 'server.apiToken.appName'),
    );
    return { access_token: token, token_type: 'bearer' };
  },

  // A connector's key does not expire (the person revokes it in the profile), so there is
  // nothing to refresh. Only personal keys made for outside agents have a short life.
  exchangeRefreshToken: () => Promise.reject(new UnsupportedGrantTypeError('No refresh tokens')),

  verifyAccessToken: async (token): Promise<AuthInfo> => {
    const auth = await apiTokenService.authenticate(token);

    if (!auth) {
      throw new InvalidTokenError('Invalid token');
    }

    return { token, clientId: auth.token.oauthClientId ?? 'personal', scopes: [] };
  },
};
