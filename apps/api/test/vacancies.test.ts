import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createUser, sessionCookie, setupApi } from './helpers.js';

const djinni = {
  title: 'Senior React Engineer',
  companyName: 'Fieldnote',
  url: 'https://djinni.co/jobs/12345-senior-react-engineer/',
  workFormat: 'remote',
  salaryMin: 4800,
  salaryMax: 5600,
  salaryCurrency: 'usd',
  salaryPeriod: 'month',
  stack: ['React', 'TypeScript'],
};

describe('vacancies', () => {
  const { request } = setupApi();

  const stageKey = async (key: string, cookie?: string) => {
    const stages = await request('/api/v1/stages', cookie ? { cookie } : {});
    return stages.body.data.find((stage: { key: string }) => stage.key === key).id as string;
  };

  it('creates one in the first stage with its source, and refuses the same link twice', async () => {
    const created = await request('/api/v1/vacancies', { method: 'POST', body: djinni });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.source, 'Djinni');
    assert.equal(created.body.data.salaryCurrency, 'USD');
    assert.equal(created.body.data.company.name, 'Fieldnote');
    assert.equal(created.body.data.stageId, await stageKey('saved'));
    assert.equal(created.body.data.events[0].type, 'created');

    const again = await request('/api/v1/vacancies', {
      method: 'POST',
      body: { ...djinni, companyName: 'FIELDNOTE' },
    });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.details[0].path, 'url');
  });

  it('moves through stages, dates the application and keeps the history', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: djinni });
    const id = body.data.id as string;

    const applied = await request(`/api/v1/vacancies/${id}/stage`, {
      method: 'POST',
      body: { stageId: await stageKey('applied') },
    });
    assert.ok(applied.body.data.appliedAt);

    const screening = await request(`/api/v1/vacancies/${id}/stage`, {
      method: 'POST',
      body: { stageId: await stageKey('screening') },
    });
    assert.deepEqual(
      screening.body.data.events.map(
        (event: { type: string; title: string }) => `${event.type}:${event.title}`,
      ),
      ['stage:Скринінг', 'stage:Відгукнувся', 'created:Added'],
    );
    assert.equal(screening.body.data.appliedAt, applied.body.data.appliedAt);

    const interview = await request(`/api/v1/vacancies/${id}/events`, {
      method: 'POST',
      body: {
        type: 'interview',
        title: 'Скринінг з HR',
        occurredAt: new Date().toISOString(),
        rating: 4,
        feedback: 'Питали про досвід з дизайн-системами',
      },
    });
    assert.equal(interview.status, 201);

    const systemEvent = screening.body.data.events[0].id as string;
    const edit = await request(`/api/v1/vacancies/${id}/events/${systemEvent}`, {
      method: 'PATCH',
      body: { title: 'changed' },
    });
    assert.equal(edit.status, 403);
  });

  it('dates moves when they really happened and follows corrected dates', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: djinni });
    const id = body.data.id as string;
    const created = body.data.events[0].id as string;

    const future = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const tooLate = await request(`/api/v1/vacancies/${id}/stage`, {
      method: 'POST',
      body: { stageId: await stageKey('applied'), occurredAt: future },
    });
    assert.equal(tooLate.status, 400);

    const applied = await request(`/api/v1/vacancies/${id}/stage`, {
      method: 'POST',
      body: { stageId: await stageKey('applied'), occurredAt: '2026-11-20' },
    });
    assert.equal(applied.status, 200);
    assert.equal(applied.body.data.appliedAt.slice(0, 10), '2026-11-20');
    assert.equal(applied.body.data.stageChangedAt, applied.body.data.appliedAt);

    // The saved date of the old vacancy goes back too, and the history is ordered by date.
    const saved = await request(`/api/v1/vacancies/${id}/events/${created}`, {
      method: 'PATCH',
      body: { occurredAt: '2026-11-18T09:00:00+02:00' },
    });
    assert.equal(saved.status, 200);
    const moveEvent = applied.body.data.events.find(
      (event: { type: string }) => event.type === 'stage',
    ).id as string;
    await request(`/api/v1/vacancies/${id}/events/${moveEvent}`, {
      method: 'PATCH',
      body: { occurredAt: '2026-11-21T10:00:00+02:00' },
    });

    const detail = await request(`/api/v1/vacancies/${id}`);
    assert.equal(detail.body.data.savedAt, '2026-11-18T07:00:00.000Z');
    assert.equal(detail.body.data.appliedAt, '2026-11-21T08:00:00.000Z');
    assert.deepEqual(
      detail.body.data.events.map((event: { type: string }) => event.type),
      ['stage', 'created'],
    );

    // A system event keeps its text, its date cannot go into the future, and it stays.
    for (const body of [{ title: 'x' }, { occurredAt: future }]) {
      const refused = await request(`/api/v1/vacancies/${id}/events/${moveEvent}`, {
        method: 'PATCH',
        body,
      });
      assert.ok([400, 403].includes(refused.status));
    }
    const removed = await request(`/api/v1/vacancies/${id}/events/${moveEvent}`, {
      method: 'DELETE',
    });
    assert.equal(removed.status, 403);

    const other = await sessionCookie(await createUser('dates@example.com'));
    const foreign = await request(`/api/v1/vacancies/${id}/events/${moveEvent}`, {
      method: 'PATCH',
      cookie: other,
      body: { occurredAt: '2026-11-01T10:00:00+02:00' },
    });
    assert.equal(foreign.status, 404);
  });

  it('keeps notes and contacts with the vacancy and finds it by stack', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: djinni });
    const id = body.data.id as string;

    await request(`/api/v1/vacancies/${id}/notes`, {
      method: 'POST',
      body: { body: 'Вилку можуть підняти' },
    });
    await request(`/api/v1/vacancies/${id}/contacts`, {
      method: 'POST',
      body: { name: 'Ірина', role: 'Recruiter', link: 'https://t.me/iryna' },
    });

    const detail = await request(`/api/v1/vacancies/${id}`);
    assert.equal(detail.body.data.notes.length, 1);
    assert.equal(detail.body.data.contacts[0].name, 'Ірина');

    const found = await request('/api/v1/vacancies?q=typescript');
    assert.equal(found.body.meta.total, 1);
    const none = await request('/api/v1/vacancies?q=golang');
    assert.equal(none.body.meta.total, 0);
  });

  it('never shows or changes another account’s vacancies', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: djinni });
    const id = body.data.id as string;
    const other = await sessionCookie(await createUser('other@example.com'));

    assert.equal((await request(`/api/v1/vacancies/${id}`, { cookie: other })).status, 404);
    assert.equal((await request('/api/v1/vacancies', { cookie: other })).body.meta.total, 0);
    assert.equal(
      (
        await request(`/api/v1/vacancies/${id}`, {
          method: 'PATCH',
          cookie: other,
          body: { title: 'x' },
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await request(`/api/v1/vacancies/${id}/notes`, {
          method: 'POST',
          cookie: other,
          body: { body: 'x' },
        })
      ).status,
      404,
    );

    // Their own stage cannot be used on this account's vacancy either.
    const foreignStage = await stageKey('applied', other);
    const move = await request(`/api/v1/vacancies/${id}/stage`, {
      method: 'POST',
      body: { stageId: foreignStage },
    });
    assert.equal(move.status, 404);
  });

  it('sums up the search on the dashboard', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: djinni });
    await request(`/api/v1/vacancies/${body.data.id as string}/stage`, {
      method: 'POST',
      body: { stageId: await stageKey('technical') },
    });
    await request('/api/v1/vacancies', {
      method: 'POST',
      body: {
        title: 'Frontend Developer',
        companyName: 'Atlas',
        stageId: await stageKey('applied'),
      },
    });

    const dashboard = await request('/api/v1/dashboard');
    assert.equal(dashboard.status, 200);
    assert.equal(dashboard.body.data.active, 2);
    assert.equal(dashboard.body.data.interviewing, 1);
    // Skipping straight to a later stage still counts as an application.
    assert.equal(dashboard.body.data.week.applied, 2);
    assert.equal(dashboard.body.data.totalVacancies, 2);
  });
});
