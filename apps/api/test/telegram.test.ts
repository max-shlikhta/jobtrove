import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import { sendDueReminders } from '../src/modules/telegram/telegram.reminders.js';
import { setupApi } from './helpers.js';

const GOOD = '123456789:AAHfakeTokenForTestsOnly_0123456789abc';
const UNKNOWN = '987654321:AAHthisTokenTelegramDoesNotKnow_012345';

// A stand-in for the Bot API on the port the tests point TELEGRAM_API_URL at.
const fake = {
  updates: [] as object[],
  sent: [] as { token: string; chat_id: string; text: string }[],
  photos: 0,
  pictures: [] as string[],
};

const telegram: Server = createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk: Buffer) => {
    raw += chunk.toString();
  });
  req.on('end', () => {
    const [, token = '', method = ''] = /^\/bot([^/]+)\/(\w+)$/.exec(req.url ?? '') ?? [];
    const answer = (status: number, body: object) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };

    if (token !== GOOD) {
      answer(401, { ok: false, description: 'Unauthorized' });
    } else if (method === 'getMe') {
      answer(200, { ok: true, result: { id: 42, username: 'my_jobtrove_bot' } });
    } else if (method === 'getUserProfilePhotos') {
      answer(200, { ok: true, result: { total_count: fake.photos, photos: [] } });
    } else if (method === 'setMyProfilePhoto') {
      fake.pictures.push(raw);
      answer(200, { ok: true, result: true });
    } else if (method === 'getUpdates') {
      answer(200, { ok: true, result: fake.updates });
    } else {
      fake.sent.push({ token, ...(JSON.parse(raw) as { chat_id: string; text: string }) });
      answer(200, { ok: true, result: {} });
    }
  });
});

describe('telegram reminders', () => {
  const { request } = setupApi();

  before(async () => {
    telegram.listen(38597, '127.0.0.1');
    await new Promise((resolve) => telegram.once('listening', resolve));
  });

  after(async () => {
    await new Promise((resolve) => telegram.close(resolve));
  });

  beforeEach(() => {
    fake.updates = [];
    fake.sent = [];
    fake.photos = 0;
    fake.pictures = [];
  });

  const connect = async () => {
    const saved = await request('/api/v1/telegram', { method: 'POST', body: { token: GOOD } });
    assert.equal(saved.status, 200);
    fake.updates = [
      { update_id: 1, message: { chat: { id: 4242, type: 'private' }, text: '/start', date: 1 } },
    ];
    return request('/api/v1/telegram/connect', { method: 'POST' });
  };

  it('takes the person’s own bot and finds their chat after /start', async () => {
    const malformed = await request('/api/v1/telegram', {
      method: 'POST',
      body: { token: 'nope' },
    });
    assert.equal(malformed.status, 400);
    const unknown = await request('/api/v1/telegram', { method: 'POST', body: { token: UNKNOWN } });
    assert.equal(unknown.status, 400);

    await request('/api/v1/telegram', { method: 'POST', body: { token: GOOD } });
    const early = await request('/api/v1/telegram/connect', { method: 'POST' });
    assert.equal(early.status, 409);

    const connected = await connect();
    assert.deepEqual(connected.body.data, { bot: 'my_jobtrove_bot', connected: true });
    assert.equal(fake.sent.length, 1);
    assert.equal(fake.sent[0]?.chat_id, '4242');
    assert.doesNotMatch(JSON.stringify(connected.body), /AAHfake/);

    const removed = await request('/api/v1/telegram', { method: 'DELETE' });
    assert.deepEqual(removed.body.data, { bot: null, connected: false });
  });

  it('gives a bot without a picture the Jobtrove logo, and keeps a picture of its own', async () => {
    await request('/api/v1/telegram', { method: 'POST', body: { token: GOOD } });
    assert.equal(fake.pictures.length, 1);
    assert.match(fake.pictures[0] ?? '', /attach:\/\/avatar/);
    assert.match(fake.pictures[0] ?? '', /image\/jpeg/);

    fake.pictures = [];
    fake.photos = 1;
    await request('/api/v1/telegram', { method: 'POST', body: { token: GOOD } });
    assert.equal(fake.pictures.length, 0);
  });

  it('reminds of a step an hour ahead, once', async () => {
    await connect();
    fake.sent = [];
    const at = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    await request('/api/v1/vacancies', {
      method: 'POST',
      body: {
        title: 'UI Engineer',
        companyName: 'Vector Health',
        nextStep: 'Дзвінок з HR',
        nextStepAt: at,
      },
    });
    const later = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
    await request('/api/v1/vacancies', {
      method: 'POST',
      body: {
        title: 'Frontend Lead',
        companyName: 'Northwind',
        nextStep: 'Фінал',
        nextStepAt: later,
      },
    });

    await sendDueReminders();
    await sendDueReminders();

    const reminders = fake.sent.filter((message) => message.text.startsWith('Через'));
    assert.equal(reminders.length, 1);
    assert.match(reminders[0]?.text ?? '', /Дзвінок з HR/);
    assert.match(reminders[0]?.text ?? '', /Vector Health/);
  });
});
