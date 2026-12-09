import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import {
  clearCookie,
  OAUTH_COOKIE,
  readCookie,
  SESSION_COOKIE,
  TWO_FACTOR_COOKIE,
  writeCookie,
} from '../../shared/http/cookies.js';
import { appUrlFor } from '../../shared/http/app-url.js';
import { parseBody, parseInput } from '../../shared/http/request.js';
import { logger, serializeError } from '../../shared/logger.js';
import { clientInfo, getSession, getUser } from './auth.middleware.js';
import {
  changePasswordSchema,
  googleCallbackSchema,
  googleStartSchema,
  loginSchema,
  twoFactorCodeSchema,
  registerSchema,
  updateProfileSchema,
} from './auth.schema.js';
import { authService } from './auth.service.js';
import { GoogleSignInError, googleService } from './google.service.js';
import { SESSION_TTL_MS, sessionService } from './session.service.js';
import { PENDING_TTL_MS, twoFactorService } from './two-factor.service.js';
import type { User } from './user.model.js';
import { userRepository } from './user.repository.js';

export const toUserDto = async (user: User) => ({
  id: user.id,
  email: user.email,
  name: user.name,
  avatarUrl: user.avatarUrl,
  headline: user.headline,
  weeklyGoal: user.weeklyGoal,
  locale: user.locale,
  hasPassword: user.passwordHash !== null,
  hasGoogle: await userRepository.hasIdentity(user.id, 'google'),
  twoFactor: twoFactorService.isOn(user),
  createdAt: user.createdAt,
});

const startSession = (res: Response, token: string) => {
  writeCookie(res, SESSION_COOKIE, token, SESSION_TTL_MS);
};

export const authController = {
  getProviders: (_req: Request, res: Response) => {
    res.json({
      data: { password: true, google: googleService.isConfigured(), signup: env.SIGNUP },
    });
  },

  register: async (req: Request, res: Response) => {
    const { token, session } = await authService.register(
      parseBody(req, registerSchema),
      clientInfo(req),
    );
    startSession(res, token);
    const user = await userRepository.findById(session.userId);
    res.status(201).json({ data: user && (await toUserDto(user)) });
  },

  login: async (req: Request, res: Response) => {
    const result = await authService.login(parseBody(req, loginSchema), clientInfo(req));

    if ('pending' in result) {
      writeCookie(res, TWO_FACTOR_COOKIE, result.pending, PENDING_TTL_MS);
      res.status(202).json({ data: { twoFactor: true } });
      return;
    }

    const { token, session } = result;
    startSession(res, token);
    const user = await userRepository.findById(session.userId);
    res.json({ data: user && (await toUserDto(user)) });
  },

  // The second step of a sign-in with two-factor on: the code from the authenticator app.
  finishTwoFactor: async (req: Request, res: Response) => {
    const { code } = parseBody(req, twoFactorCodeSchema);
    const { token, session } = await twoFactorService.finish(
      readCookie(req, TWO_FACTOR_COOKIE) ?? '',
      code,
      clientInfo(req),
    );
    clearCookie(res, TWO_FACTOR_COOKIE);
    startSession(res, token);
    const user = await userRepository.findById(session.userId);
    res.json({ data: user && (await toUserDto(user)) });
  },

  setupTwoFactor: async (_req: Request, res: Response) => {
    res.json({ data: await twoFactorService.setup(getUser(res)) });
  },

  enableTwoFactor: async (req: Request, res: Response) => {
    const user = getUser(res);
    await twoFactorService.enable(user, parseBody(req, twoFactorCodeSchema).code);
    res.json({ data: await toUserDto(user) });
  },

  disableTwoFactor: async (req: Request, res: Response) => {
    const user = getUser(res);
    await twoFactorService.disable(user, parseBody(req, twoFactorCodeSchema).code);
    res.json({ data: await toUserDto(user) });
  },

  logout: async (_req: Request, res: Response) => {
    const { session } = res.locals;

    if (session) {
      await sessionService.end(session);
    }

    clearCookie(res, SESSION_COOKIE);
    res.status(204).end();
  },

  me: async (_req: Request, res: Response) => {
    res.json({ data: await toUserDto(getUser(res)) });
  },

  updateProfile: async (req: Request, res: Response) => {
    const user = await userRepository.update(getUser(res), parseBody(req, updateProfileSchema));
    res.json({ data: await toUserDto(user) });
  },

  // Every session ends, this one included, then this browser signs in again at once.
  changePassword: async (req: Request, res: Response) => {
    const user = getUser(res);
    const { currentPassword, newPassword } = parseBody(req, changePasswordSchema);
    getSession(res);
    await authService.changePassword(user, currentPassword, newPassword);
    const { token } = await sessionService.create(user, clientInfo(req));
    startSession(res, token);
    res.status(204).end();
  },

  startGoogle: (req: Request, res: Response) => {
    const { url, flowCookie, ttlMs } = googleService.start(
      appUrlFor(req),
      parseInput(googleStartSchema, req.query),
    );
    writeCookie(res, OAUTH_COOKIE, flowCookie, ttlMs);
    res.redirect(302, url);
  },

  finishGoogle: async (req: Request, res: Response) => {
    const query = parseInput(googleCallbackSchema, req.query);
    const appUrl = appUrlFor(req);
    const flowCookie = readCookie(req, OAUTH_COOKIE);
    const { returnTo } = googleService.redirectsFromFlow(flowCookie);
    clearCookie(res, OAUTH_COOKIE);

    try {
      if (query.error || !query.code || !query.state) {
        throw new GoogleSignInError(query.error ?? 'missing_code');
      }

      const result = await googleService.finish(
        appUrl,
        query.code,
        query.state,
        flowCookie,
        clientInfo(req),
      );

      if ('pending' in result) {
        writeCookie(res, TWO_FACTOR_COOKIE, result.pending, PENDING_TTL_MS);
        res.redirect(302, `${appUrl}/login?step=code`);
        return;
      }

      startSession(res, result.token);
      res.redirect(302, `${appUrl}${returnTo ?? '/'}`);
    } catch (error) {
      if (error instanceof GoogleSignInError) {
        logger.warn('Google sign-in rejected', { reason: error.reason, detail: error.detail });
      } else {
        logger.error('Google sign-in failed', { error: serializeError(error) });
      }

      const reason = error instanceof GoogleSignInError ? error.reason : 'server_error';
      res.redirect(302, `${appUrl}/login?error=${encodeURIComponent(reason)}`);
    }
  },
};
