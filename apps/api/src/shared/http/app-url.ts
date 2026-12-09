import type { Request } from 'express';
import { env } from '../../config/env.js';

const appUrls = [env.APP_URL, ...env.EXTRA_APP_URLS].map((url) => new URL(url));

export const appOrigins = new Set(appUrls.map((url) => url.origin));

// The address this browser opened the app at. Next.js passes the Host it was asked for as
// X-Forwarded-Host; only a configured address is ever picked, so the header cannot send anyone
// elsewhere.
export const appUrlFor = (req: Request) => {
  const host = (req.get('x-forwarded-host') ?? req.get('host') ?? '').split(',')[0]?.trim();
  const match = appUrls.find((url) => url.host === host) ?? appUrls[0];

  return match?.origin ?? env.APP_URL;
};
