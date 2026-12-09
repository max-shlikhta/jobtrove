import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createUser, sessionCookie, setupApi } from './helpers.js';

type Hit = { kind: string; id: string; vacancyId: string; title: string; snippet: string };

describe('search', () => {
  const { request } = setupApi();

  const seed = async () => {
    const { body } = await request('/api/v1/vacancies', {
      method: 'POST',
      body: {
        title: 'Frontend Engineer',
        companyName: 'Lumen',
        description: 'Будуємо платформу для логістики. Команда пише на Svelte і Go.',
        requirements: ['Досвід з Kubernetes від двох років'],
      },
    });
    const id = body.data.id as string;

    await request(`/api/v1/vacancies/${id}/notes`, {
      method: 'POST',
      body: { body: 'Рекрутерка сказала, що вилка до 6000 і є пам’ять про опціони' },
    });
    await request(`/api/v1/vacancies/${id}/contacts`, {
      method: 'POST',
      body: { name: 'Оксана Мельник', role: 'Tech Lead', email: 'oksana@lumen.io' },
    });
    await request(`/api/v1/vacancies/${id}/events`, {
      method: 'POST',
      body: {
        type: 'interview',
        title: 'Технічна співбесіда',
        occurredAt: new Date().toISOString(),
        feedback: 'Питали про GraphQL і кешування',
      },
    });

    return id;
  };

  const find = async (q: string, cookie?: string) => {
    const response = await request(
      `/api/v1/search?q=${encodeURIComponent(q)}`,
      cookie ? { cookie } : {},
    );
    assert.equal(response.status, 200);
    return response.body.data as Hit[];
  };

  it('finds notes, contacts, events and the long texts of a vacancy', async () => {
    const id = await seed();

    const note = await find('вилка опціони');
    const [first] = note;
    assert.equal(note.length, 1);
    assert.ok(first);
    assert.equal(first.kind, 'note');
    assert.equal(first.vacancyId, id);
    assert.match(first.snippet, /вилка до 6000/);

    assert.equal((await find('мельник'))[0]?.kind, 'contact');
    assert.equal((await find('lumen.io'))[0]?.title, 'Оксана Мельник');
    assert.equal((await find('graphql'))[0]?.kind, 'event');
    assert.equal((await find('kubernetes'))[0]?.kind, 'vacancy');
    assert.match((await find('svelte'))[0]?.snippet ?? '', /Svelte/);
  });

  it('reads a word typed on the wrong layout and either apostrophe', async () => {
    await seed();

    // «пкфзрйд» is «graphql» typed with the Ukrainian layout on.
    assert.equal((await find('пкфзрйд'))[0]?.kind, 'event');
    assert.equal((await find("пам'ять"))[0]?.kind, 'note');
  });

  it('wants every word and answers nothing for an empty query', async () => {
    await seed();

    assert.equal((await find('вилка kubernetes')).length, 0);
    const empty = await request('/api/v1/search?q=');
    assert.equal(empty.status, 400);
  });

  it('never shows another account what it found', async () => {
    await seed();
    const other = await sessionCookie(await createUser('search-other@example.com'));

    assert.equal((await find('мельник', other)).length, 0);
    assert.equal((await find('вилка', other)).length, 0);
  });
});
