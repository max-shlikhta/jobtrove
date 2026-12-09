import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isMainThread } from 'node:worker_threads';
import { loadTestDatabaseUrl } from './test-database.js';

const { url } = loadTestDatabaseUrl();

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = url;
process.env.LOG_LEVEL ??= 'silent';
process.env.HOST ??= '127.0.0.1';
process.env.PORT ??= '38581';
process.env.APP_URL = 'http://localhost:38580';
process.env.EXTRA_APP_URLS = 'https://jobtrove.example';
process.env.AUTH_SECRET ??= 'test-secret-that-is-long-enough-for-hmac-keys';
process.env.SIGNUP = 'open';
process.env.GOOGLE_CLIENT_ID = 'test-google-client';
process.env.GOOGLE_CLIENT_SECRET = 'test-google-secret';
process.env.GOOGLE_TOKEN_URL = 'https://google.test/token';
process.env.INBOX_POLL_SECONDS = '0';
process.env.INBOX_USER_EMAIL = '';
process.env.TELEGRAM_API_URL = 'http://127.0.0.1:38597';
process.env.TELEGRAM_REMINDER_SECONDS = '0';

if (isMainThread) {
  const inbox = mkdtempSync(join(tmpdir(), 'jobtrove-inbox-'));

  process.env.INBOX_DIR = inbox;
  process.on('exit', () => {
    rmSync(inbox, { recursive: true, force: true });
  });
}
