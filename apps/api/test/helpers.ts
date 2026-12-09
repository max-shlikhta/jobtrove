import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach } from 'node:test';
import { createApp } from '../src/app.js';
import { sequelize } from '../src/database/index.js';
import { createAccount } from '../src/modules/auth/auth.service.js';
import { loginRateLimiter } from '../src/modules/auth/rate-limiter.js';
import { sessionService } from '../src/modules/auth/session.service.js';
import type { User } from '../src/modules/auth/user.model.js';
import { SESSION_COOKIE } from '../src/shared/http/cookies.js';

type RequestOptions = {
  method?: string;
  body?: unknown;
  // Sent as it is (a file upload), with the content type given in headers.
  rawBody?: Uint8Array | string;
  headers?: Record<string, string>;
  cookie?: string | null;
};

export type ApiResponse<T = any> = {
  status: number;
  headers: Headers;
  body: T;
  bytes: Uint8Array;
};

const truncateTables = async () => {
  const database = sequelize.getDatabaseName();

  if (!database.endsWith('_test')) {
    throw new Error(`Refusing to truncate tables in "${database}"`);
  }

  const [rows] = await sequelize.query(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename NOT LIKE 'Sequelize%'`,
  );
  const tables = (rows as { tablename: string }[]).map(({ tablename }) => `"${tablename}"`);

  if (tables.length > 0) {
    await sequelize.query(`TRUNCATE ${tables.join(', ')} RESTART IDENTITY CASCADE`);
  }
};

export const createUser = (email = `user-${Math.random().toString(36).slice(2)}@example.com`) =>
  createAccount({ email, password: 'a long enough password' });

export const sessionCookie = async (user: User) => {
  const { token } = await sessionService.create(user, {});
  return `${SESSION_COOKIE}=${token}`;
};

export const cookieFrom = (headers: Headers) =>
  headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0] ?? '')
    .find(
      (cookie) =>
        cookie.startsWith(`${SESSION_COOKIE}=`) && cookie.length > SESSION_COOKIE.length + 1,
    );

// A running API on a free port, a clean database before each test, and one signed-in user.
export const setupApi = () => {
  let server: Server | undefined;
  let baseUrl = '';
  const state = { user: undefined as User | undefined, cookie: '' };

  before(async () => {
    server = createApp().listen(0, '127.0.0.1');
    await new Promise((resolve) => server?.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  beforeEach(async () => {
    loginRateLimiter.clear();
    await truncateTables();
    state.user = await createUser('max@example.com');
    state.cookie = await sessionCookie(state.user);
  });

  after(async () => {
    await new Promise((resolve) => server?.close(resolve));
    await sequelize.close();
  });

  const request = async <T = any>(
    path: string,
    options: RequestOptions = {},
  ): Promise<ApiResponse<T>> => {
    const cookie = options.cookie === undefined ? state.cookie : options.cookie;
    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      redirect: 'manual',
      headers: {
        ...(options.body !== undefined && { 'content-type': 'application/json' }),
        ...(cookie && { cookie }),
        ...options.headers,
      },
      ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
      ...(options.rawBody !== undefined && { body: options.rawBody }),
    });
    const bytes = new Uint8Array(await response.arrayBuffer());
    const text = new TextDecoder().decode(bytes);
    return {
      bytes,
      status: response.status,
      headers: response.headers,
      body:
        text && response.headers.get('content-type')?.includes('json')
          ? (JSON.parse(text) as T)
          : (undefined as T),
    };
  };

  return { request, state };
};
