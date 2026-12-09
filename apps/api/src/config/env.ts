import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const API_ROOT = fileURLToPath(new URL('../../', import.meta.url));

try {
  process.loadEnvFile(new URL('../../.env', import.meta.url));
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
    throw error;
  }
}

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === '' ? undefined : value));

const envShape = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1),
  PORT: z.coerce.number().int().min(1).max(65535),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DB_LOGGING: z.stringbool().default(false),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).optional(),
  AUTH_SECRET: z
    .string()
    .min(32, 'AUTH_SECRET must be at least 32 characters')
    .refine((value) => !value.startsWith('change-me'), 'Replace the AUTH_SECRET placeholder'),
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  COOKIE_SECURE: z.stringbool().optional(),
  // Express "trust proxy": which proxies may set X-Forwarded-For (hop count, address list or false)
  TRUST_PROXY: z
    .string()
    .trim()
    .default('loopback')
    .transform((value) => {
      if (value === 'false') {
        return false;
      }

      return /^\d+$/.test(value) ? Number(value) : value;
    }),
  // The address people open (the web app); the API answers behind it on the same origin.
  APP_URL: z.url().transform((value) => value.replace(/\/+$/, '')),
  // More addresses that serve the same app (a tunnel, a LAN name), comma-separated.
  EXTRA_APP_URLS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((url) => url.trim().replace(/\/+$/, ''))
        .filter(Boolean),
    )
    .pipe(z.array(z.url())),
  // New accounts: anyone with the address (open), or only those created by `npm run user:create`.
  SIGNUP: z.enum(['open', 'closed']).default('open'),
  GOOGLE_CLIENT_ID: optionalText,
  GOOGLE_CLIENT_SECRET: optionalText,
  GOOGLE_AUTH_URL: z.url().default('https://accounts.google.com/o/oauth2/v2/auth'),
  GOOGLE_TOKEN_URL: z.url().default('https://oauth2.googleapis.com/token'),
  // Vacancy files dropped here (by Claude or a script) become vacancies (modules/inbox).
  INBOX_DIR: z
    .string()
    .min(1)
    .default('../../inbox')
    .transform((value) => resolve(API_ROOT, value)),
  INBOX_POLL_SECONDS: z.coerce.number().int().min(0).max(3600).default(5),
  // Whose vacancies inbox files become when a file names no one: needed once there are several users.
  INBOX_USER_EMAIL: optionalText.pipe(z.email().optional()),
  // Each person's own Telegram bot sends their reminders (modules/telegram); 0 turns the check off.
  TELEGRAM_API_URL: z.url().default('https://api.telegram.org'),
  TELEGRAM_REMINDER_SECONDS: z.coerce.number().int().min(0).max(3600).default(60),
});

const parsed = envShape.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues
    .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment (apps/api/.env):\n${problems}`);
}

if (Boolean(parsed.data.GOOGLE_CLIENT_ID) !== Boolean(parsed.data.GOOGLE_CLIENT_SECRET)) {
  throw new Error('Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither');
}

export const env = parsed.data;
