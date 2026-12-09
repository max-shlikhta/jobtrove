import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { currentStep, totpAt } from '../src/shared/security/totp.js';
import { cookieFrom, setupApi } from './helpers.js';

const pendingCookie = (headers: Headers) =>
  headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0] ?? '')
    .find((cookie) => cookie.startsWith('jobtrove_2fa=') && cookie.length > 'jobtrove_2fa='.length);

describe('two-factor sign-in', () => {
  const { request } = setupApi();

  const turnOn = async (step: number) => {
    const setup = await request('/api/v1/auth/me/two-factor/setup', { method: 'POST' });
    assert.equal(setup.status, 200);
    const secret = setup.body.data.secret as string;
    assert.match(setup.body.data.url as string, /^otpauth:\/\/totp\/Jobtrove/);

    const wrong = await request('/api/v1/auth/me/two-factor/enable', {
      method: 'POST',
      body: { code: '000000' === totpAt(secret, step) ? '111111' : '000000' },
    });
    assert.equal(wrong.status, 401);

    const enabled = await request('/api/v1/auth/me/two-factor/enable', {
      method: 'POST',
      body: { code: totpAt(secret, step) },
    });
    assert.equal(enabled.status, 200);
    assert.equal(enabled.body.data.twoFactor, true);
    return secret;
  };

  const signIn = () =>
    request('/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'max@example.com', password: 'a long enough password' },
      cookie: null,
    });

  it('asks for the code after the password and takes each code once', async () => {
    const now = currentStep();
    const secret = await turnOn(now);

    const first = await signIn();
    assert.equal(first.status, 202);
    assert.equal(cookieFrom(first.headers), undefined);
    const pending = pendingCookie(first.headers);
    assert.ok(pending);

    const bad = await request('/api/v1/auth/login/two-factor', {
      method: 'POST',
      body: { code: '12345' },
      cookie: pending,
    });
    assert.equal(bad.status, 400);

    // The code already used to turn it on does not count again.
    const replay = await request('/api/v1/auth/login/two-factor', {
      method: 'POST',
      body: { code: totpAt(secret, now) },
      cookie: pending,
    });
    assert.equal(replay.status, 401);

    const done = await request('/api/v1/auth/login/two-factor', {
      method: 'POST',
      body: { code: totpAt(secret, now + 1) },
      cookie: pending,
    });
    assert.equal(done.status, 200);
    const session = cookieFrom(done.headers);
    assert.ok(session);
    assert.equal((await request('/api/v1/auth/me', { cookie: session })).status, 200);

    const noPending = await request('/api/v1/auth/login/two-factor', {
      method: 'POST',
      body: { code: totpAt(secret, now + 1) },
      cookie: null,
    });
    assert.equal(noPending.status, 401);
  });

  it('turns off only with a code', async () => {
    const now = currentStep();
    const secret = await turnOn(now - 1);

    const wrong = await request('/api/v1/auth/me/two-factor/disable', {
      method: 'POST',
      body: { code: totpAt(secret, now - 1) },
    });
    assert.equal(wrong.status, 401);

    const off = await request('/api/v1/auth/me/two-factor/disable', {
      method: 'POST',
      body: { code: totpAt(secret, now) },
    });
    assert.equal(off.status, 200);
    assert.equal(off.body.data.twoFactor, false);
    assert.equal((await signIn()).status, 200);
  });
});
