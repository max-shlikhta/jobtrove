import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { appUrlFor } from './app-url.js';

export const SESSION_COOKIE = 'jobtrove_session';
export const OAUTH_COOKIE = 'jobtrove_oauth';
// A sign-in waiting for its two-factor code (modules/auth/two-factor.service.ts).
export const TWO_FACTOR_COOKIE = 'jobtrove_2fa';

// Secure over HTTPS (a tunnel), plain on http://localhost, so one running app serves both.
const optionsFor = (res: Response): CookieOptions => ({
  httpOnly: true,
  secure:
    env.COOKIE_SECURE ?? (env.NODE_ENV === 'production' || appUrlFor(res.req).startsWith('https:')),
  sameSite: 'lax',
  path: '/',
});

export const readCookie = (req: Request, name: string) => {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const separator = part.indexOf('=');

    if (separator > 0 && part.slice(0, separator).trim() === name) {
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return undefined;
      }
    }
  }

  return undefined;
};

export const writeCookie = (res: Response, name: string, value: string, maxAgeMs: number) => {
  res.cookie(name, value, { ...optionsFor(res), maxAge: maxAgeMs });
};

export const clearCookie = (res: Response, name: string) => {
  res.clearCookie(name, optionsFor(res));
};
