import type { Request, RequestHandler, Response } from 'express';
import { AppError } from '../../shared/app-error.js';
import { readCookie, SESSION_COOKIE, writeCookie } from '../../shared/http/cookies.js';
import type { Session } from './session.model.js';
import { type ClientInfo, SESSION_TTL_MS, sessionService } from './session.service.js';
import type { User } from './user.model.js';

export const clientInfo = (req: Request): ClientInfo => ({
  userAgent: req.get('user-agent'),
  ip: req.ip,
});

export const loadSession: RequestHandler = async (req, res, next) => {
  const token = readCookie(req, SESSION_COOKIE);
  const auth = await sessionService.authenticate(token);

  if (auth) {
    res.locals.session = auth.session;
    res.locals.user = auth.user;
  }

  if (token && auth?.renewed) {
    writeCookie(res, SESSION_COOKIE, token, SESSION_TTL_MS);
  }

  next();
};

export const requireUser: RequestHandler = (_req, res, next) => {
  getUser(res);
  next();
};

export const getSession = (res: Response): Session => {
  const { session } = res.locals;

  if (!session) {
    throw new AppError('UNAUTHORIZED', 'Not signed in');
  }

  return session;
};

export const getUser = (res: Response): User => {
  const { user } = res.locals;

  if (!user) {
    throw new AppError('UNAUTHORIZED', 'Not signed in');
  }

  return user;
};
