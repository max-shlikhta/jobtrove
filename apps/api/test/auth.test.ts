import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cookieFrom, setupApi } from './helpers.js';

describe('auth', () => {
  const { request } = setupApi();

  it('registers, signs in and out', async () => {
    const registered = await request('/api/v1/auth/register', {
      method: 'POST',
      cookie: null,
      body: { email: 'New@Example.com', password: 'correct horse battery', name: 'Олена' },
    });
    assert.equal(registered.status, 201);
    assert.equal(registered.body.data.email, 'new@example.com');
    assert.equal(registered.body.data.hasPassword, true);
    const cookie = cookieFrom(registered.headers);
    assert.ok(cookie);

    const stages = await request('/api/v1/stages', { cookie });
    assert.deepEqual(
      stages.body.data.map((stage: { key: string }) => stage.key),
      [
        'saved',
        'applied',
        'screening',
        'technical',
        'test_task',
        'final',
        'offer',
        'rejected',
        'archived',
      ],
    );

    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      cookie: null,
      body: { email: 'new@example.com', password: 'correct horse battery' },
    });
    assert.equal(login.status, 200);
    const loginCookie = cookieFrom(login.headers);

    assert.equal(
      (await request('/api/v1/auth/logout', { method: 'POST', cookie: loginCookie })).status,
      204,
    );
    assert.equal((await request('/api/v1/auth/me', { cookie: loginCookie })).status, 401);
  });

  it('refuses a wrong password and a taken email the same way every time', async () => {
    const wrong = await request('/api/v1/auth/login', {
      method: 'POST',
      cookie: null,
      body: { email: 'max@example.com', password: 'not the password' },
    });
    assert.equal(wrong.status, 401);

    const unknown = await request('/api/v1/auth/login', {
      method: 'POST',
      cookie: null,
      body: { email: 'nobody@example.com', password: 'not the password' },
    });
    assert.deepEqual(unknown.body, wrong.body);

    const taken = await request('/api/v1/auth/register', {
      method: 'POST',
      cookie: null,
      body: { email: 'MAX@example.com', password: 'another long password' },
    });
    assert.equal(taken.status, 409);
  });

  it('keeps everything behind a session and refuses other sites', async () => {
    assert.equal((await request('/api/v1/vacancies', { cookie: null })).status, 401);

    const crossSite = await request('/api/v1/vacancies', {
      method: 'POST',
      headers: { origin: 'https://evil.example' },
      body: { title: 'x', companyName: 'y' },
    });
    assert.equal(crossSite.status, 403);
  });

  it('serves every configured address with its own cookies and Google redirect', async () => {
    const login = await request('/api/v1/auth/login', {
      method: 'POST',
      cookie: null,
      headers: { origin: 'https://jobtrove.example', 'x-forwarded-host': 'jobtrove.example' },
      body: { email: 'max@example.com', password: 'a long enough password' },
    });
    assert.equal(login.status, 200);
    assert.match(login.headers.getSetCookie().join('\n'), /jobtrove_session=[^;]+;.*Secure/);

    const local = await request('/api/v1/auth/login', {
      method: 'POST',
      cookie: null,
      headers: { origin: 'http://localhost:38580', 'x-forwarded-host': 'localhost:38580' },
      body: { email: 'max@example.com', password: 'a long enough password' },
    });
    assert.equal(local.status, 200);
    assert.doesNotMatch(local.headers.getSetCookie().join('\n'), /Secure/);

    const redirectFor = async (host: string) => {
      const start = await request('/api/v1/auth/google', {
        cookie: null,
        headers: { 'x-forwarded-host': host },
      });
      return new URL(start.headers.get('location') ?? '').searchParams.get('redirect_uri');
    };
    assert.equal(
      await redirectFor('jobtrove.example'),
      'https://jobtrove.example/api/v1/auth/google/callback',
    );
    assert.equal(
      await redirectFor('evil.example'),
      'http://localhost:38580/api/v1/auth/google/callback',
    );
  });

  it('updates the profile and ends other sessions on a new password', async () => {
    const profile = await request('/api/v1/auth/me', {
      method: 'PATCH',
      body: { name: 'Max', headline: 'Frontend, remote', weeklyGoal: 12 },
    });
    assert.equal(profile.status, 200);
    assert.equal(profile.body.data.weeklyGoal, 12);

    const changed = await request('/api/v1/auth/me/password', {
      method: 'POST',
      body: { currentPassword: 'a long enough password', newPassword: 'a brand new password' },
    });
    assert.equal(changed.status, 204);
    assert.equal((await request('/api/v1/auth/me')).status, 401);
    assert.equal(
      (await request('/api/v1/auth/me', { cookie: cookieFrom(changed.headers) ?? null })).status,
      200,
    );
  });

  it('starts Google sign-in with PKCE and a signed flow cookie', async () => {
    const start = await request('/api/v1/auth/google?returnTo=/vacancies', { cookie: null });
    assert.equal(start.status, 302);
    const location = new URL(start.headers.get('location') ?? '');
    assert.equal(location.searchParams.get('client_id'), 'test-google-client');
    assert.equal(location.searchParams.get('code_challenge_method'), 'S256');
    assert.ok(start.headers.getSetCookie().some((cookie) => cookie.startsWith('jobtrove_oauth=')));
  });
});
