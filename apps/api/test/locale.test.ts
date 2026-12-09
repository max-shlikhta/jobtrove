import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { setupApi } from './helpers.js';

const LOCALES_DIR = new URL('../../../locales/', import.meta.url);

const read = (file: string) =>
  JSON.parse(readFileSync(new URL(file, LOCALES_DIR), 'utf8')) as Record<string, unknown>;

// Every key path of a catalog; an array counts as one value (help topics may differ in length).
const keysOf = (node: unknown, prefix = ''): string[] =>
  node !== null && typeof node === 'object' && !Array.isArray(node)
    ? Object.entries(node).flatMap(([key, value]) =>
        keysOf(value, prefix ? `${prefix}.${key}` : key),
      )
    : [prefix];

describe('locales', () => {
  const { request } = setupApi();

  it('has the same keys in every language as in Ukrainian', () => {
    const source = keysOf(read('uk.json')).sort();

    for (const file of readdirSync(LOCALES_DIR).filter((name) => name.endsWith('.json'))) {
      const keys = keysOf(read(file)).sort();
      assert.deepEqual(
        source.filter((key) => !keys.includes(key)),
        [],
        `${file} misses keys of uk.json`,
      );
      assert.deepEqual(
        keys.filter((key) => !source.includes(key)),
        [],
        `${file} has keys uk.json has not`,
      );
      assert.equal(typeof (read(file).meta as { name?: unknown }).name, 'string');
    }
  });

  it('keeps the language in the profile and names default stages in it', async () => {
    const me = await request('/api/v1/auth/me');
    assert.equal(me.body.data.locale, null);

    const wrong = await request('/api/v1/auth/me', { method: 'PATCH', body: { locale: 'xx' } });
    assert.equal(wrong.status, 400);

    const changed = await request('/api/v1/auth/me', { method: 'PATCH', body: { locale: 'en' } });
    assert.equal(changed.status, 200);
    assert.equal(changed.body.data.locale, 'en');

    const stages = await request('/api/v1/stages');
    const saved = stages.body.data[0];
    assert.equal(saved.name, 'Saved');
    assert.equal(saved.renamed, false);

    const renamed = await request(`/api/v1/stages/${saved.id as string}`, {
      method: 'PATCH',
      body: { name: 'Wishlist' },
    });
    assert.equal(renamed.body.data.name, 'Wishlist');
    assert.equal(renamed.body.data.renamed, true);

    // A renamed stage keeps its name in every language.
    await request('/api/v1/auth/me', { method: 'PATCH', body: { locale: 'uk' } });
    const kept = await request('/api/v1/stages');
    assert.equal(kept.body.data[0].name, 'Wishlist');
    assert.equal(kept.body.data[1].name, 'Відгукнувся');

    const reset = await request(`/api/v1/stages/${saved.id as string}`, {
      method: 'PATCH',
      body: { name: null },
    });
    assert.equal(reset.body.data.name, 'Збережено');
    assert.equal(reset.body.data.renamed, false);
  });

  it('writes a stage move into the timeline in the person’s language', async () => {
    await request('/api/v1/auth/me', { method: 'PATCH', body: { locale: 'en' } });
    const stages = await request('/api/v1/stages');
    const applied = stages.body.data.find((stage: { key: string }) => stage.key === 'applied');
    const created = await request('/api/v1/vacancies', {
      method: 'POST',
      body: { title: 'Frontend Engineer', companyName: 'Acme' },
    });
    const moved = await request(`/api/v1/vacancies/${created.body.data.id as string}/stage`, {
      method: 'POST',
      body: { stageId: applied.id },
    });
    assert.equal(moved.status, 200);
    assert.ok(
      moved.body.data.events.some(
        (event: { type: string; title: string }) =>
          event.type === 'stage' && event.title === 'Applied',
      ),
    );
  });
});
