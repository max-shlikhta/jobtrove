import type { RequestHandler } from 'express';
import { AppError } from '../app-error.js';
import { appOrigins } from '../http/app-url.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Cookies are SameSite=Lax; this also refuses a changing request a browser sends from another site.
export const verifyOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.get('origin');

  if (SAFE_METHODS.has(req.method) || origin === undefined || appOrigins.has(origin)) {
    next();
    return;
  }

  throw new AppError('FORBIDDEN', 'Cross-site request refused');
};
