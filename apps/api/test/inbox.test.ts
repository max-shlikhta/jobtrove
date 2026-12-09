import assert from 'node:assert/strict';
import { readdir, readFile, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { env } from '../src/config/env.js';
import { inboxService } from '../src/modules/inbox/inbox.service.js';
import { createUser, setupApi } from './helpers.js';

// Files younger than a second are left for the next pass, as if still being written.
const drop = async (name: string, content: unknown) => {
  const path = join(env.INBOX_DIR, name);
  await writeFile(path, typeof content === 'string' ? content : JSON.stringify(content));
  const past = new Date(Date.now() - 5000);
  await utimes(path, past, past);
};

describe('inbox', () => {
  const { request } = setupApi();

  it('turns a file into a vacancy with its note and contacts', async () => {
    await drop('2026-12-08-fieldnote.json', {
      version: 1,
      stage: 'saved',
      vacancy: {
        title: 'Senior React Engineer',
        companyName: 'Fieldnote',
        url: 'https://djinni.co/jobs/1-senior-react/',
        requirements: ['5+ years of React'],
      },
      note: 'Знайдено Claude',
      contacts: [{ name: 'Ірина', role: 'Recruiter' }],
    });

    const [result] = await inboxService.processPending();
    assert.equal(result?.status, 'created');
    assert.ok(
      (await readdir(join(env.INBOX_DIR, 'processed'))).includes('2026-12-08-fieldnote.json'),
    );

    const list = await request('/api/v1/vacancies');
    assert.equal(list.body.data[0].addedBy, 'inbox');
    const detail = await request(`/api/v1/vacancies/${list.body.data[0].id as string}`);
    assert.equal(detail.body.data.notes[0].body, 'Знайдено Claude');
    assert.equal(detail.body.data.contacts[0].name, 'Ірина');
  });

  it('imports an old application with its real dates', async () => {
    await drop('old.json', {
      version: 1,
      savedAt: '2026-11-10',
      stageHistory: [
        { stage: 'applied', date: '2026-11-11' },
        { stage: 'screening', date: '2026-11-17' },
      ],
      vacancy: { title: 'Frontend Engineer', companyName: 'Polar Pay' },
    });
    await drop('backwards.json', {
      version: 1,
      stageHistory: [
        { stage: 'applied', date: '2026-11-11' },
        { stage: 'screening', date: '2026-11-01' },
      ],
      vacancy: { title: 'Backwards', companyName: 'Acme' },
    });

    const results = await inboxService.processPending();
    assert.deepEqual(results.map((result) => result.status).sort(), ['created', 'failed']);

    const [vacancy] = (await request('/api/v1/vacancies')).body.data;
    const detail = (await request(`/api/v1/vacancies/${vacancy.id as string}`)).body.data;
    assert.equal(detail.savedAt.slice(0, 10), '2026-11-10');
    assert.equal(detail.appliedAt.slice(0, 10), '2026-11-11');
    assert.equal(detail.stageChangedAt.slice(0, 10), '2026-11-17');
    assert.deepEqual(
      detail.events.map((event: { title: string }) => event.title),
      ['Скринінг', 'Відгукнувся', 'Added from the inbox'],
    );
  });

  it('sets aside a broken file with the reason next to it', async () => {
    await drop('broken.json', { version: 1, vacancy: { title: 'No company' } });

    const [result] = await inboxService.processPending();
    assert.equal(result?.status, 'failed');
    const reason = await readFile(join(env.INBOX_DIR, 'failed', 'broken.json.error.txt'), 'utf8');
    assert.match(reason, /companyName/);
  });

  it('needs to know whose file it is once there are several accounts', async () => {
    await createUser('second@example.com');
    await drop('whose.json', { version: 1, vacancy: { title: 'QA', companyName: 'Acme' } });
    const [unnamed] = await inboxService.processPending();
    assert.equal(unnamed?.status, 'failed');

    await drop('named.json', {
      version: 1,
      user: 'second@example.com',
      vacancy: { title: 'QA', companyName: 'Acme' },
    });
    const [named] = await inboxService.processPending();
    assert.equal(named?.status, 'created');
    assert.equal((await request('/api/v1/vacancies')).body.meta.total, 0);
  });
});
