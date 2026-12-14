import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inflateRawSync } from 'node:zlib';
import { createUser, sessionCookie, setupApi } from './helpers.js';

const vacancy = {
  title: 'Senior React Engineer',
  companyName: 'Fieldnote',
  url: 'https://djinni.co/jobs/12345-senior-react-engineer/',
  salaryMin: 4800,
  salaryMax: 5600,
  salaryCurrency: 'USD',
};

// The text of one file inside a zip (an .xlsx), found by its name in the local headers.
const unzipEntry = (archive: Uint8Array, name: string) => {
  const buffer = Buffer.from(archive);
  let offset = 0;

  while (buffer.readUInt32LE(offset) === 0x04034b50) {
    const size = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extra = buffer.readUInt16LE(offset + 28);
    const entryName = buffer.toString('utf8', offset + 30, offset + 30 + nameLength);
    const start = offset + 30 + nameLength + extra;

    if (entryName === name) {
      return inflateRawSync(buffer.subarray(start, start + size)).toString('utf8');
    }

    offset = start + size;
  }

  return undefined;
};

describe('design v2', () => {
  const { request } = setupApi();

  const stageId = async (key: string) => {
    const stages = await request('/api/v1/stages');
    return stages.body.data.find((stage: { key: string }) => stage.key === key).id as string;
  };

  it('keeps the files sent for a vacancy, and only for its owner', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: vacancy });
    const id = body.data.id as string;

    const uploaded = await request(`/api/v1/vacancies/${id}/files`, {
      method: 'POST',
      rawBody: '%PDF-1.4 a résumé',
      headers: {
        'content-type': 'application/pdf',
        'x-file-name': encodeURIComponent('Резюме v3.pdf'),
        'x-sent-at': '2026-11-28',
      },
    });
    assert.equal(uploaded.status, 201);
    assert.equal(uploaded.body.data.name, 'Резюме v3.pdf');
    assert.equal(uploaded.body.data.contentType, 'application/pdf');
    const fileId = uploaded.body.data.id as string;

    const detail = await request(`/api/v1/vacancies/${id}`);
    assert.equal(detail.body.data.files.length, 1);
    assert.equal(detail.body.data.files[0].content, undefined);

    const download = await request(`/api/v1/vacancies/${id}/files/${fileId}`);
    assert.equal(download.status, 200);
    assert.equal(new TextDecoder().decode(download.bytes), '%PDF-1.4 a résumé');
    assert.match(download.headers.get('content-disposition') ?? '', /attachment/);

    const empty = await request(`/api/v1/vacancies/${id}/files`, {
      method: 'POST',
      rawBody: '',
      headers: { 'content-type': 'application/pdf', 'x-file-name': 'a.pdf' },
    });
    assert.equal(empty.status, 400);

    const other = await sessionCookie(await createUser());
    assert.equal(
      (await request(`/api/v1/vacancies/${id}/files/${fileId}`, { cookie: other })).status,
      404,
    );
    assert.equal(
      (
        await request(`/api/v1/vacancies/${id}/files`, {
          method: 'POST',
          cookie: other,
          rawBody: 'x',
          headers: { 'content-type': 'text/plain', 'x-file-name': 'x.txt' },
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await request(`/api/v1/vacancies/${id}/files/${fileId}`, {
          method: 'DELETE',
          cookie: other,
        })
      ).status,
      404,
    );

    assert.equal(
      (await request(`/api/v1/vacancies/${id}/files/${fileId}`, { method: 'DELETE' })).status,
      204,
    );
  });

  it('shows next steps and interviews in the calendar and serves them as a private feed', async () => {
    const soon = new Date(Date.now() + 2 * 86_400_000);
    const { body } = await request('/api/v1/vacancies', {
      method: 'POST',
      body: { ...vacancy, nextStep: 'Технічна співбесіда', nextStepAt: soon.toISOString() },
    });
    const id = body.data.id as string;
    await request(`/api/v1/vacancies/${id}/events`, {
      method: 'POST',
      body: {
        type: 'interview',
        title: 'Скринінг',
        occurredAt: new Date(Date.now() + 86_400_000).toISOString(),
        durationMinutes: 30,
      },
    });

    const from = new Date(Date.now() - 86_400_000).toISOString();
    const to = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const calendar = await request(
      `/api/v1/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    );
    assert.equal(calendar.status, 200);
    assert.deepEqual(
      calendar.body.data.map(
        (item: { kind: string; title: string }) => `${item.kind}:${item.title}`,
      ),
      ['event:Скринінг', 'next_step:Технічна співбесіда'],
    );

    const subscription = await request('/api/v1/calendar/subscription');
    const url = new URL(subscription.body.data.url as string);
    assert.equal(
      (await request('/api/v1/calendar/subscription')).body.data.url,
      subscription.body.data.url,
    );

    const feed = await request(url.pathname, { cookie: null });
    assert.equal(feed.status, 200);
    const ics = new TextDecoder().decode(feed.bytes);
    assert.match(ics, /BEGIN:VCALENDAR/);
    assert.match(ics, /SUMMARY:Технічна співбесіда · Fieldnote/);
    assert.match(ics, /TRIGGER:-PT1H/);

    // Another account's session sees nothing of it; a new link retires the old one.
    const other = await sessionCookie(await createUser());
    const otherCalendar = await request(
      `/api/v1/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      { cookie: other },
    );
    assert.equal(otherCalendar.body.data.length, 0);

    await request('/api/v1/calendar/subscription', { method: 'POST' });
    assert.equal((await request(url.pathname, { cookie: null })).status, 404);
    assert.equal(
      (await request('/api/v1/calendar/feed/not-a-real-token-at-all-0000.ics', { cookie: null }))
        .status,
      404,
    );
  });

  it('exports vacancies as an Excel workbook, only the account’s own', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: vacancy });
    await request('/api/v1/vacancies', {
      method: 'POST',
      body: { title: 'Frontend Lead', companyName: 'Kraken & Co' },
    });

    const file = await request('/api/v1/vacancies/export.xlsx');
    assert.equal(file.status, 200);
    assert.match(file.headers.get('content-type') ?? '', /spreadsheetml/);
    const sheet = unzipEntry(file.bytes, 'xl/worksheets/sheet1.xml') ?? '';
    assert.match(sheet, /Senior React Engineer/);
    assert.match(sheet, /Kraken &amp; Co/);
    assert.match(sheet, /<v>4800<\/v>/);

    const picked = await request(`/api/v1/vacancies/export.xlsx?ids=${String(body.data.id)}`);
    const pickedSheet = unzipEntry(picked.bytes, 'xl/worksheets/sheet1.xml') ?? '';
    assert.doesNotMatch(pickedSheet, /Kraken/);

    const other = await sessionCookie(await createUser());
    const otherSheet =
      unzipEntry(
        (await request('/api/v1/vacancies/export.xlsx', { cookie: other })).bytes,
        'xl/worksheets/sheet1.xml',
      ) ?? '';
    assert.doesNotMatch(otherSheet, /Senior React Engineer/);
  });

  it('adds weekly history, sources, funnels and the streak to the dashboard', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: vacancy });
    const id = body.data.id as string;
    await request(`/api/v1/vacancies/${id}/stage`, {
      method: 'POST',
      body: { stageId: await stageId('applied') },
    });
    await request(`/api/v1/vacancies/${id}/stage`, {
      method: 'POST',
      body: { stageId: await stageId('screening') },
    });

    const dashboard = await request('/api/v1/dashboard');
    const data = dashboard.body.data;
    assert.equal(data.weeks.length, 8);
    assert.equal(data.weeks.at(-1).applied, 1);
    assert.equal(data.weeks.at(-1).active, 1);
    assert.equal(data.sources.length, 1);
    assert.deepEqual(
      { ...data.sources[0], responseDays: undefined },
      { source: 'Djinni', applied: 1, interviews: 1, offers: 0, responseDays: undefined },
    );
    // The move to screening right after applying is the first answer.
    assert.equal(typeof data.sources[0].responseDays, 'number');
    assert.equal(data.funnels.week[0].count, 1);
    assert.equal(data.funnels.all[1].count, 1);
    assert.equal(typeof data.streak, 'number');
    assert.equal(data.activeDelta, 1);
    assert.equal(data.upcoming.length, 0);
  });

  it('does not count a move that was undone as reaching a stage or as an answer', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: vacancy });
    const id = body.data.id as string;

    for (const key of ['applied', 'screening', 'applied']) {
      await request(`/api/v1/vacancies/${id}/stage`, {
        method: 'POST',
        body: { stageId: await stageId(key) },
      });
    }

    const data = (await request('/api/v1/dashboard')).body.data;
    assert.equal(data.interviewRate, 0);
    assert.equal(data.funnel[0].count, 1);
    assert.equal(data.funnel[1].count, 0);
    assert.equal(data.funnels.all[1].count, 0);
    assert.equal(data.weeks.at(-1).interviewRate, 0);
    assert.equal(data.sources[0].interviews, 0);
    assert.equal(data.averageResponseDays, null);

    // Moving on again counts, and so does being rejected after it.
    for (const key of ['screening', 'rejected']) {
      await request(`/api/v1/vacancies/${id}/stage`, {
        method: 'POST',
        body: { stageId: await stageId(key) },
      });
    }

    const after = (await request('/api/v1/dashboard')).body.data;
    assert.equal(after.interviewRate, 1);
    assert.equal(after.funnels.all[1].count, 1);
    assert.equal(after.sources[0].interviews, 1);
    assert.equal(typeof after.averageResponseDays, 'number');
  });

  it('counts an application dated before the vacancy was added in the funnel', async () => {
    // An agent adds the vacancy today, then moves it to "applied" dated three days ago.
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: vacancy });
    const id = body.data.id as string;
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    await request(`/api/v1/vacancies/${id}/stage`, {
      method: 'POST',
      body: { stageId: await stageId('applied'), occurredAt: threeDaysAgo },
    });

    const data = (await request('/api/v1/dashboard')).body.data;
    assert.equal(data.funnels.month[0].count, 1);
    assert.equal(data.funnels.all[0].count, 1);
    assert.equal(data.funnel[0].count, 1);
  });

  it('shows a next step booked as an interview once, in the calendar and the dashboard', async () => {
    const at = new Date(Date.now() + 2 * 86_400_000);
    at.setUTCSeconds(0, 0);
    const { body } = await request('/api/v1/vacancies', {
      method: 'POST',
      body: { ...vacancy, nextStep: 'Технічна співбесіда', nextStepAt: at.toISOString() },
    });
    await request(`/api/v1/vacancies/${body.data.id as string}/events`, {
      method: 'POST',
      body: { type: 'interview', title: 'Технічна співбесіда', occurredAt: at.toISOString() },
    });

    const from = new Date(Date.now() - 86_400_000).toISOString();
    const to = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const calendar = await request(
      `/api/v1/calendar?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    );
    assert.deepEqual(
      calendar.body.data.map((item: { kind: string }) => item.kind),
      ['event'],
    );

    const dashboard = await request('/api/v1/dashboard');
    assert.equal(dashboard.body.data.upcoming.length, 1);
    assert.equal(dashboard.body.data.upcoming[0].type, 'interview');
  });

  it('keeps the preparation checklist of a vacancy for its owner only', async () => {
    const { body } = await request('/api/v1/vacancies', { method: 'POST', body: vacancy });
    const id = body.data.id as string;
    assert.deepEqual(body.data.prep, []);

    const prep = [
      { text: 'Розповідь про себе', done: true },
      { text: 'Питання до рекрутера', done: false },
    ];
    const saved = await request(`/api/v1/vacancies/${id}`, { method: 'PATCH', body: { prep } });
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.body.data.prep, prep);

    const other = await sessionCookie(await createUser());
    const foreign = await request(`/api/v1/vacancies/${id}`, {
      method: 'PATCH',
      body: { prep: [] },
      cookie: other,
    });
    assert.equal(foreign.status, 404);
    const again = await request(`/api/v1/vacancies/${id}`);
    assert.deepEqual(again.body.data.prep, prep);
  });

  it('keeps the board order the person sets, and only within their own column', async () => {
    const saved = await stageId('saved');
    const applied = await stageId('applied');
    const add = async (title: string) =>
      (
        await request('/api/v1/vacancies', {
          method: 'POST',
          body: { ...vacancy, title, url: `${vacancy.url}${title}` },
        })
      ).body.data.id as string;
    const a = await add('A');
    const b = await add('B');
    const c = await add('C');
    const column = async (id: string) =>
      ((await request('/api/v1/vacancies')).body.data as { id: string; stageId: string }[])
        .filter((item) => item.stageId === id)
        .map((item) => item.id);

    const ordered = await request('/api/v1/vacancies/order', {
      method: 'POST',
      body: { stageId: saved, ids: [b, c, a] },
    });
    assert.equal(ordered.status, 204);
    assert.deepEqual(await column(saved), [b, c, a]);

    // A card left out (hidden by a filter) keeps its place below the ones given.
    await request('/api/v1/vacancies/order', {
      method: 'POST',
      body: { stageId: saved, ids: [a] },
    });
    assert.deepEqual(await column(saved), [a, b, c]);

    // A card moved to another stage arrives on top there, and can then be placed.
    const d = await add('D');
    await request(`/api/v1/vacancies/${d}/stage`, { method: 'POST', body: { stageId: applied } });
    await request(`/api/v1/vacancies/${c}/stage`, { method: 'POST', body: { stageId: applied } });
    assert.deepEqual(await column(applied), [c, d]);
    await request('/api/v1/vacancies/order', {
      method: 'POST',
      body: { stageId: applied, ids: [d, c] },
    });
    assert.deepEqual(await column(applied), [d, c]);

    const wrongStage = await request('/api/v1/vacancies/order', {
      method: 'POST',
      body: { stageId: applied, ids: [a] },
    });
    assert.equal(wrongStage.status, 400);

    const other = await sessionCookie(await createUser());
    const foreign = await request('/api/v1/vacancies/order', {
      method: 'POST',
      cookie: other,
      body: { stageId: saved, ids: [a] },
    });
    assert.equal(foreign.status, 404);
  });
});
