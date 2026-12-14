import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { agentRateLimit } from '../src/modules/agent/agent.rate-limit.js';
import { ApiToken } from '../src/modules/api-token/api-token.model.js';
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

  it('makes a key for a short time and tells the agent when it ends', async () => {
    const created = await request('/api/v1/api-tokens', {
      method: 'POST',
      body: { lifetimeMinutes: 30 },
    });
    assert.equal(created.status, 201);
    const left = Date.parse(created.body.data.expiresAt as string) - Date.now();
    assert.ok(left > 29 * 60_000 && left <= 30 * 60_000, `left ${String(left)}`);

    const call = agent(created.body.data.token as string);
    const me = await call('/me');
    assert.equal(me.status, 200);
    assert.ok([29, 30].includes(me.body.data.key.expiresInMinutes as number));
    assert.equal(me.headers.get('x-key-expires-at'), created.body.data.expiresAt);
    assert.ok(Number(me.headers.get('x-key-expires-in')) > 29 * 60);

    // An hour when the person does not choose; only the offered lifetimes are taken.
    const plain = await request('/api/v1/api-tokens', { method: 'POST', body: {} });
    const plainLeft = Date.parse(plain.body.data.expiresAt as string) - Date.now();
    assert.ok(plainLeft > 59 * 60_000 && plainLeft <= 60 * 60_000);
    const forever = await request('/api/v1/api-tokens', {
      method: 'POST',
      body: { lifetimeMinutes: 100_000 },
    });
    assert.equal(forever.status, 400);

    await ApiToken.update(
      { expiresAt: new Date(Date.now() - 1000) },
      { where: { id: created.body.data.id as string } },
    );
    const ended = await call('/me');
    assert.equal(ended.status, 401);
    assert.match(ended.body.error.message, /expired/);
    assert.deepEqual(ended.body.error.details, [{ path: 'key', message: 'expired' }]);

    // An ended key stays listed, marked by its time, and no longer counts against the limit.
    const list = await request('/api/v1/api-tokens');
    const listed = list.body.data.find(
      (token: { id: string }) => token.id === created.body.data.id,
    );
    assert.ok(Date.parse(listed.expiresAt as string) < Date.now());
  });

  it('does everything the app does except deleting', async () => {
    const call = agent(await makeKey());
    const created = await call('/vacancies', {
      method: 'POST',
      body: { vacancy: { title: 'Backend', companyName: 'Northwind' }, note: 'Перша' },
    });
    const id = created.body.data.id as string;
    const noteId = created.body.data.notes[0].id as string;

    const note = await call(`/vacancies/${id}/notes/${noteId}`, {
      method: 'PATCH',
      body: { body: 'Виправлена' },
    });
    assert.equal(note.status, 200);
    assert.equal(note.body.data.body, 'Виправлена');

    const contact = await call(`/vacancies/${id}/contacts`, {
      method: 'POST',
      body: { name: 'Олена', role: 'Recruiter' },
    });
    assert.equal(contact.status, 201);
    const contactId = contact.body.data.id as string;
    const contactPatch = await call(`/vacancies/${id}/contacts/${contactId}`, {
      method: 'PATCH',
      body: { email: 'olena@example.com' },
    });
    assert.equal(contactPatch.body.data.email, 'olena@example.com');

    const event = await call(`/vacancies/${id}/events`, {
      method: 'POST',
      body: {
        type: 'interview',
        title: 'Технічна співбесіда',
        occurredAt: '2026-12-01T10:00:00+02:00',
      },
    });
    assert.equal(event.status, 201);
    const eventPatch = await call(`/vacancies/${id}/events/${event.body.data.id as string}`, {
      method: 'PATCH',
      body: { rating: 4, feedback: 'Добре пройшло' },
    });
    assert.equal(eventPatch.status, 200);
    assert.equal(eventPatch.body.data.rating, 4);

    const file = await call(`/vacancies/${id}/files`, {
      method: 'POST',
      body: {
        name: 'cover.txt',
        contentType: 'text/plain',
        contentBase64: Buffer.from('hello').toString('base64'),
      },
    });
    assert.equal(file.status, 201);
    const filePatch = await call(`/vacancies/${id}/files/${file.body.data.id as string}`, {
      method: 'PATCH',
      body: { name: 'cover-letter.txt' },
    });
    assert.equal(filePatch.body.data.name, 'cover-letter.txt');

    const renamed = await call('/stages/saved', { method: 'PATCH', body: { name: 'Цікаві' } });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.body.data.name, 'Цікаві');

    const second = await call('/vacancies', {
      method: 'POST',
      body: { vacancy: { title: 'Frontend', companyName: 'Northwind' } },
    });
    const order = await call('/stages/saved/order', {
      method: 'PUT',
      body: { ids: [second.body.data.id, id] },
    });
    assert.equal(order.status, 200);
    assert.deepEqual(
      order.body.data.map((vacancy: { id: string }) => vacancy.id),
      [second.body.data.id, id],
    );

    assert.equal((await call('/overview')).status, 200);
    const calendar = await call(
      '/calendar?from=2026-11-25T00:00:00%2B02:00&to=2026-12-10T00:00:00%2B02:00',
    );
    assert.equal(calendar.status, 200);
    assert.equal((await call('/search?q=Олена')).body.meta.total >= 1, true);

    const profile = await call('/profile', { method: 'PATCH', body: { weeklyGoal: 15 } });
    assert.equal(profile.body.data.weeklyGoal, 15);
    assert.equal((await call('/profile')).body.data.weeklyGoal, 15);

    // Nothing can be deleted with a key: deleting is only for MCP.
    for (const path of [
      `/vacancies/${id}`,
      `/vacancies/${id}/notes/${noteId}`,
      `/vacancies/${id}/contacts/${contactId}`,
      `/vacancies/${id}/files/${file.body.data.id as string}`,
      `/vacancies/${id}/events/${event.body.data.id as string}`,
    ]) {
      assert.equal((await call(path, { method: 'DELETE' })).status, 404, path);
    }

    const after = await call(`/vacancies/${id}`);
    assert.equal(after.body.data.contacts.length, 1);
    assert.equal(after.body.data.files.length, 1);
    const spec = await request('/api/v1/agent/openapi.json', { cookie: null });
    const methods = Object.values(spec.body.paths as Record<string, object>).flatMap((item) =>
      Object.keys(item),
    );
    assert.equal(methods.includes('delete'), false);
  });

  it('never lets another account change records through the new calls', async () => {
    const mine = agent(await makeKey());
    const created = await mine('/vacancies', {
      method: 'POST',
      body: { vacancy: { title: 'QA', companyName: 'Acme' }, note: 'Моя' },
    });
    const id = created.body.data.id as string;
    const noteId = created.body.data.notes[0].id as string;
    const contact = await mine(`/vacancies/${id}/contacts`, {
      method: 'POST',
      body: { name: 'Ігор' },
    });

    const other = await createUser('third@example.com');
    const theirs = agent(await makeKey(await sessionCookie(other)));
    const tries: [string, string, unknown][] = [
      ['PATCH', `/vacancies/${id}/notes/${noteId}`, { body: 'x' }],
      ['POST', `/vacancies/${id}/contacts`, { name: 'x' }],
      ['PATCH', `/vacancies/${id}/contacts/${contact.body.data.id as string}`, { name: 'x' }],
      [
        'POST',
        `/vacancies/${id}/events`,
        { type: 'message', title: 'x', occurredAt: '2026-12-01T10:00:00+02:00' },
      ],
      [
        'POST',
        `/vacancies/${id}/files`,
        { name: 'x.txt', contentBase64: Buffer.from('x').toString('base64') },
      ],
    ];

    for (const [method, path, body] of tries) {
      assert.equal((await theirs(path, { method, body })).status, 404, `${method} ${path}`);
    }

    assert.equal(
      (await theirs('/stages/saved/order', { method: 'PUT', body: { ids: [id] } })).status >= 400,
      true,
    );
    assert.equal((await theirs('/search?q=Ігор')).body.meta.total, 0);
    const still = await mine(`/vacancies/${id}`);
    assert.equal(still.body.data.notes[0].body, 'Моя');
    assert.equal(still.body.data.contacts[0].name, 'Ігор');
  });
});
