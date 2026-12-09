import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { agentRateLimit } from '../src/modules/agent/agent.rate-limit.js';
import { createUser, sessionCookie, setupApi } from './helpers.js';

describe('agent API', () => {
  const { request } = setupApi();

  beforeEach(() => {
    agentRateLimit.clear();
  });

  // A key made from the profile with the session, as the person does it.
  const makeKey = async (cookie?: string) => {
    const created = await request('/api/v1/api-tokens', {
      method: 'POST',
      body: { name: 'Claude' },
      ...(cookie && { cookie }),
    });
    assert.equal(created.status, 201);
    return created.body.data.token as string;
  };

  const agent =
    (key: string) =>
    (path: string, options: { method?: string; body?: unknown } = {}) =>
      request(`/api/v1/agent${path}`, {
        ...options,
        cookie: null,
        headers: { authorization: `Bearer ${key}` },
      });

  it('shows a key once, keeps only its hint, and stops it when revoked', async () => {
    const key = await makeKey();
    assert.match(key, /^ofl_[\w-]{43}$/);

    const list = await request('/api/v1/api-tokens');
    assert.equal(list.body.data.length, 1);
    assert.equal(list.body.data[0].hint, key.slice(-4));
    assert.equal(list.body.data[0].token, undefined);
    assert.equal(list.body.data[0].lastUsedAt, null);

    const me = await agent(key)('/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.data.email, 'max@example.com');
    assert.equal(me.body.data.key.name, 'Claude');
    assert.notEqual((await request('/api/v1/api-tokens')).body.data[0].lastUsedAt, null);

    const revoked = await request(`/api/v1/api-tokens/${list.body.data[0].id as string}`, {
      method: 'DELETE',
    });
    assert.equal(revoked.status, 204);
    assert.equal((await agent(key)('/me')).status, 401);
  });

  it('makes a key with one click, with a plain name', async () => {
    const created = await request('/api/v1/api-tokens', { method: 'POST', body: {} });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.name, 'AI-агент');
    assert.match(created.body.data.token as string, /^ofl_/);
  });

  it('signs in only with a key, never with the session cookie', async () => {
    assert.equal((await request('/api/v1/agent/me')).status, 401);
    assert.equal((await agent('ofl_wrong')('/me')).status, 401);
    const anonymous = await request('/api/v1/api-tokens', { cookie: null });
    assert.equal(anonymous.status, 401);
  });

  it('stops an address that keeps sending wrong keys', async () => {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      assert.equal((await agent('ofl_wrong')('/me')).status, 401);
    }

    assert.equal((await agent('ofl_wrong')('/me')).status, 429);
  });

  it('describes itself without a key', async () => {
    const spec = await request('/api/v1/agent/openapi.json', { cookie: null });
    assert.equal(spec.status, 200);
    assert.equal(spec.body.openapi, '3.1.0');
    assert.equal(spec.body.servers[0].url, 'http://localhost:38580/api/v1/agent');
    assert.ok(spec.body.paths['/vacancies/from-url'].post.operationId);
  });

  it('adds a vacancy with its history, finds it, moves it and adds a note', async () => {
    const call = agent(await makeKey());
    const created = await call('/vacancies', {
      method: 'POST',
      body: {
        savedAt: '2026-11-10',
        stageHistory: [{ stage: 'applied', date: '2026-11-11' }],
        vacancy: {
          title: 'Senior React Engineer',
          companyName: 'Fieldnote',
          url: 'https://djinni.co/jobs/1-senior-react/',
          stack: ['React', 'TypeScript'],
        },
        note: 'Знайдено агентом',
      },
    });
    assert.equal(created.status, 201);
    const vacancy = created.body.data;
    assert.equal(vacancy.addedBy, 'api');
    assert.equal(vacancy.stage.key, 'applied');
    assert.equal(vacancy.appUrl, `http://localhost:38580/vacancies/${vacancy.id as string}`);
    assert.equal(vacancy.notes[0].body, 'Знайдено агентом');
    assert.equal(vacancy.appliedAt.slice(0, 10), '2026-11-11');

    const again = await call('/vacancies', {
      method: 'POST',
      body: {
        vacancy: {
          title: 'Same',
          companyName: 'Fieldnote',
          url: 'https://djinni.co/jobs/1-senior-react',
        },
      },
    });
    assert.equal(again.status, 409);
    assert.match(again.body.error.details[0].message, new RegExp(vacancy.id as string));

    const byUrl = await call('/vacancies?url=https://djinni.co/jobs/1-senior-react');
    assert.equal(byUrl.body.meta.total, 1);
    assert.equal((await call('/vacancies?q=typescript')).body.meta.total, 1);
    assert.equal((await call('/vacancies?stage=saved')).body.meta.total, 0);
    assert.equal((await call('/vacancies?stage=nope')).status, 400);

    const moved = await call(`/vacancies/${vacancy.id as string}/stage`, {
      method: 'POST',
      body: { stage: 'screening', date: '2026-11-20' },
    });
    assert.equal(moved.status, 200);
    assert.equal(moved.body.data.stage.key, 'screening');

    const note = await call(`/vacancies/${vacancy.id as string}/notes`, {
      method: 'POST',
      body: { body: 'Рекрутерка відповіла' },
    });
    assert.equal(note.status, 201);

    const patched = await call(`/vacancies/${vacancy.id as string}`, {
      method: 'PATCH',
      body: { nextStep: 'Підготувати питання про команду' },
    });
    assert.equal(patched.body.data.nextStep, 'Підготувати питання про команду');
    assert.equal(patched.body.data.notes.length, 2);

    const web = await request(`/api/v1/vacancies/${vacancy.id as string}`);
    assert.equal(web.body.data.events.at(-1).title, 'Added by an AI agent');
  });

  it('never shows or changes another account through its key', async () => {
    const mine = agent(await makeKey());
    const created = await mine('/vacancies', {
      method: 'POST',
      body: { vacancy: { title: 'Frontend', companyName: 'Polar Pay' } },
    });
    const id = created.body.data.id as string;

    const other = await createUser('other@example.com');
    const theirs = agent(await makeKey(await sessionCookie(other)));
    assert.equal((await theirs('/vacancies')).body.meta.total, 0);
    assert.equal((await theirs(`/vacancies/${id}`)).status, 404);
    assert.equal(
      (await theirs(`/vacancies/${id}/stage`, { method: 'POST', body: { stage: 'applied' } }))
        .status,
      404,
    );
    assert.equal(
      (await theirs(`/vacancies/${id}/notes`, { method: 'POST', body: { body: 'x' } })).status,
      404,
    );
    assert.equal(
      (await theirs(`/vacancies/${id}`, { method: 'PATCH', body: { title: 'Mine' } })).status,
      404,
    );

    const theirKeys = await request('/api/v1/api-tokens', {
      cookie: await sessionCookie(other),
    });
    const revoke = await request(`/api/v1/api-tokens/${theirKeys.body.data[0].id as string}`, {
      method: 'DELETE',
    });
    assert.equal(revoke.status, 404);
  });
});
