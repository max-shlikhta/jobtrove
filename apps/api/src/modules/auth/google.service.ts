import { twoFactorService } from './two-factor.service.js';
import { createHash } from 'node:crypto';
import { UniqueConstraintError } from 'sequelize';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/app-error.js';
import { randomToken, sign, unsign } from '../../shared/security/secret-box.js';
import { type ClientInfo, sessionService } from './session.service.js';
import { createAccount } from './auth.service.js';
import { userRepository } from './user.repository.js';

const FLOW_TTL_MS = 10 * 60 * 1000;
const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

const flowSchema = z.object({
  state: z.string(),
  nonce: z.string(),
  verifier: z.string(),
  expiresAt: z.number(),
  returnTo: z.string().optional(),
  errorTo: z.string().optional(),
});

const tokenResponseSchema = z.object({ id_token: z.string() });

const claimsSchema = z.object({
  iss: z.string(),
  aud: z.string(),
  sub: z.string(),
  exp: z.number(),
  nonce: z.string().optional(),
  email: z.email(),
  email_verified: z.boolean(),
  // Profile extras are optional: a bad value is dropped instead of failing the sign-in.
  name: z.string().trim().min(1).max(255).optional().catch(undefined),
  picture: z
    .url({ protocol: /^https$/ })
    .max(1024)
    .optional()
    .catch(undefined),
});

export class GoogleSignInError extends Error {
  readonly reason: string;
  // Why it failed, for the server log only (never tokens or secrets).
  readonly detail: string | undefined;

  constructor(reason: string, detail?: string) {
    super(`Google sign-in failed: ${reason}`);
    this.name = 'GoogleSignInError';
    this.reason = reason;
    this.detail = detail;
  }
}

// Google must list this exact address for every app address (APP_URL and EXTRA_APP_URLS).
const redirectUri = (appUrl: string) => `${appUrl}/api/v1/auth/google/callback`;

const credentials = () => {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new AppError('NOT_FOUND', 'Google sign-in is not configured');
  }

  return { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };
};

const decodeIdToken = (idToken: string) => {
  const [, payload] = idToken.split('.');

  try {
    return claimsSchema.parse(JSON.parse(Buffer.from(payload ?? '', 'base64url').toString('utf8')));
  } catch (error) {
    throw new GoogleSignInError('invalid_token', `unreadable id_token: ${String(error)}`);
  }
};

const readFlow = (cookie: string | undefined, state: string) => {
  if (!cookie) {
    throw new GoogleSignInError('invalid_state', 'flow cookie missing');
  }

  const value = unsign(cookie);
  const flow = value ? flowSchema.safeParse(JSON.parse(value)) : undefined;

  if (!flow?.success) {
    throw new GoogleSignInError('invalid_state', 'flow cookie signature or format is invalid');
  }

  if (flow.data.state !== state) {
    throw new GoogleSignInError('invalid_state', 'state does not match');
  }

  if (flow.data.expiresAt < Date.now()) {
    throw new GoogleSignInError('invalid_state', 'flow expired');
  }

  return flow.data;
};

const exchangeCode = async (code: string, verifier: string, redirectTo: string) => {
  const { clientId, clientSecret } = credentials();
  const response = await fetch(env.GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectTo,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch((error: unknown) => {
    const cause = error instanceof Error ? error.cause : undefined;
    throw new GoogleSignInError(
      'google_unreachable',
      `${String(error)}${cause instanceof Error ? `: ${cause.message}` : ''}`,
    );
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
      error_description?: string;
    };
    throw new GoogleSignInError(
      'token_exchange_failed',
      `HTTP ${response.status} ${body.error ?? ''} ${body.error_description ?? ''}; redirect_uri=${redirectTo}`,
    );
  }

  const parsed = tokenResponseSchema.safeParse(await response.json());

  if (!parsed.success) {
    throw new GoogleSignInError('token_exchange_failed', 'no id_token in the token response');
  }

  return parsed.data.id_token;
};

// Where to send the browser afterwards; read even when the sign-in itself fails, because the
// signed cookie is ours. Paths were validated as admin-local when the flow started.
const redirectsFromFlow = (cookie: string | undefined) => {
  const value = cookie ? unsign(cookie) : undefined;

  if (!value) {
    return {};
  }

  try {
    const flow = flowSchema.safeParse(JSON.parse(value));
    return flow.success ? { returnTo: flow.data.returnTo, errorTo: flow.data.errorTo } : {};
  } catch {
    return {};
  }
};

export const googleService = {
  redirectsFromFlow,

  isConfigured: () => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),

  start: (
    appUrl: string,
    redirects: { returnTo?: string | undefined; errorTo?: string | undefined } = {},
  ) => {
    const { clientId } = credentials();
    const flow = {
      state: randomToken(),
      nonce: randomToken(),
      verifier: randomToken(48),
      expiresAt: Date.now() + FLOW_TTL_MS,
      ...(redirects.returnTo && { returnTo: redirects.returnTo }),
      ...(redirects.errorTo && { errorTo: redirects.errorTo }),
    };
    const url = new URL(env.GOOGLE_AUTH_URL);

    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri(appUrl),
      response_type: 'code',
      scope: 'openid email profile',
      state: flow.state,
      nonce: flow.nonce,
      code_challenge: createHash('sha256').update(flow.verifier).digest('base64url'),
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();

    return { url: url.toString(), flowCookie: sign(JSON.stringify(flow)), ttlMs: FLOW_TTL_MS };
  },

  finish: async (
    appUrl: string,
    code: string,
    state: string,
    flowCookie: string | undefined,
    client: ClientInfo,
  ) => {
    const flow = readFlow(flowCookie, state);
    const claims = decodeIdToken(await exchangeCode(code, flow.verifier, redirectUri(appUrl)));
    const { clientId } = credentials();

    const problem = !ISSUERS.has(claims.iss)
      ? `unexpected issuer ${claims.iss}`
      : claims.aud !== clientId
        ? 'audience is not this client'
        : claims.exp * 1000 < Date.now()
          ? 'token expired (check the computer clock)'
          : claims.nonce !== flow.nonce
            ? 'nonce does not match'
            : undefined;

    if (problem) {
      throw new GoogleSignInError('invalid_token', problem);
    }

    if (!claims.email_verified) {
      throw new GoogleSignInError('email_not_verified');
    }

    const identity = await userRepository.findIdentity('google', claims.sub);
    const email = claims.email.toLowerCase();
    const existing = identity
      ? await userRepository.findById(identity.userId)
      : await userRepository.findByEmail(email);

    if (existing && !existing.isActive) {
      throw new GoogleSignInError('no_account', 'account is deactivated');
    }

    if (!existing && env.SIGNUP !== 'open') {
      throw new GoogleSignInError('no_account', 'no user with the Google email, sign-up closed');
    }

    const user =
      existing ??
      (await createAccount({
        email,
        name: claims.name ?? null,
        avatarUrl: claims.picture ?? null,
      }));

    if (!identity) {
      try {
        await userRepository.createIdentity({
          userId: user.id,
          provider: 'google',
          providerUserId: claims.sub,
          email,
        });
      } catch (error) {
        if (error instanceof UniqueConstraintError) {
          throw new GoogleSignInError('linked_to_another_google_account');
        }

        throw error;
      }
    }

    await userRepository.update(user, {
      lastLoginAt: new Date(),
      // Keep the Google photo fresh; the name is only filled in, never overwritten.
      ...(claims.picture && { avatarUrl: claims.picture }),
      ...(!user.name && claims.name && { name: claims.name }),
    });

    // With two-factor on, Google stands for the password: the code comes next.
    if (twoFactorService.isOn(user)) {
      return { pending: twoFactorService.pendingFor(user) };
    }

    return sessionService.create(user, client);
  },
};
