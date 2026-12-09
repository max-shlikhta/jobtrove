import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

// The web app reaches the API through its own origin, so the session cookie stays first-party.
// The address is fixed when the app is built: API_URL from scripts/start.mjs, else HOST and PORT
// from apps/api/.env. Without either (`next typegen` in CI) there is no proxy.
const apiEnvFile = new URL('../api/.env', import.meta.url);
const apiEnv = existsSync(apiEnvFile) ? parseEnv(readFileSync(apiEnvFile, 'utf8')) : {};
const apiUrl =
  process.env.API_URL ??
  (apiEnv.HOST && apiEnv.PORT ? `http://${apiEnv.HOST}:${apiEnv.PORT}` : undefined);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The dev badge sits over the phone's bottom navigation.
  devIndicators: false,
  allowedDevOrigins: process.env.ALLOWED_DEV_ORIGINS?.split(',').map((host) => host.trim()) ?? [],
  rewrites: () => {
    if (!apiUrl) {
      console.warn('API_URL is not set: /api/v1 is not proxied to the API');
      return Promise.resolve([]);
    }

    // OAuth discovery for MCP connectors (Claude, ChatGPT) lives at the root, by its standards.
    const wellKnown = [
      '/.well-known/oauth-authorization-server',
      '/.well-known/oauth-authorization-server/:path*',
      '/.well-known/oauth-protected-resource',
      '/.well-known/oauth-protected-resource/:path*',
      '/.well-known/openid-configuration',
    ];

    return Promise.resolve([
      { source: '/api/v1/:path*', destination: `${apiUrl}/api/v1/:path*` },
      ...wellKnown.map((source) => ({ source, destination: `${apiUrl}${source}` })),
    ]);
  },
};

// The language of each request and its messages (/locales): src/i18n/request.ts.
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

export default withNextIntl(nextConfig);
