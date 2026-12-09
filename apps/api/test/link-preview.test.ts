import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseJobPage } from '../src/modules/vacancy/vacancy.link.js';
import { createUser, sessionCookie, setupApi } from './helpers.js';

const page = `<!doctype html><html><head>
<title>Senior React Engineer — Fieldnote | Djinni</title>
<meta property="og:title" content="Senior React Engineer at Fieldnote">
<script type="application/ld+json">{ broken</script>
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"Djinni"},{
  "@type":"JobPosting",
  "title":"Senior React Engineer",
  "hiringOrganization":{"@type":"Organization","name":"Fieldnote"},
  "jobLocationType":"TELECOMMUTE",
  "jobLocation":{"@type":"Place","address":{"addressLocality":"Київ","addressCountry":"UA"}},
  "baseSalary":{"@type":"MonetaryAmount","currency":"usd","value":{"minValue":4800,"maxValue":"5 600","unitText":"MONTH"}},
  "skills":"React, TypeScript, GraphQL",
  "qualifications":"<ul><li>5+ years with React</li><li>Strong TypeScript</li></ul>",
  "description":"<p>We build tools for editors &amp; writers.</p><ul><li>Own the editor</li></ul>"
}]}
</script></head><body></body></html>`;

describe('link preview', () => {
  const { request } = setupApi();

  it('reads a JobPosting from the page and skips a broken block', () => {
    const preview = parseJobPage(page, 'https://djinni.co/jobs/1/');
    assert.equal(preview.title, 'Senior React Engineer');
    assert.equal(preview.companyName, 'Fieldnote');
    assert.equal(preview.location, 'Київ');
    assert.equal(preview.workFormat, 'remote');
    assert.equal(preview.salaryMin, 4800);
    assert.equal(preview.salaryMax, 5600);
    assert.equal(preview.salaryCurrency, 'USD');
    assert.equal(preview.salaryPeriod, 'month');
    assert.deepEqual(preview.stack, ['React', 'TypeScript', 'GraphQL']);
    assert.deepEqual(preview.requirements, ['5+ years with React', 'Strong TypeScript']);
    assert.match(preview.description ?? '', /editors & writers\.\n+• Own the editor/);
  });

  it('falls back to Open Graph and leaves what the page does not say empty', () => {
    const preview = parseJobPage(
      '<meta property="og:title" content="Frontend Developer"><meta name="description" content="Polar Pay is hiring">',
      'https://example.com/job',
    );
    assert.equal(preview.title, 'Frontend Developer');
    assert.equal(preview.description, 'Polar Pay is hiring');
    assert.equal(preview.companyName, null);
    assert.equal(preview.salaryMin, null);
    assert.equal(preview.salaryCurrency, null);
    assert.deepEqual(preview.stack, []);
  });

  it('refuses addresses inside the server network', async () => {
    for (const url of [
      'http://127.0.0.1:5432/',
      'http://localhost/',
      'http://[::1]/',
      'http://10.0.0.5/',
    ]) {
      const response = await request('/api/v1/vacancies/link-preview', {
        method: 'POST',
        body: { url },
      });
      assert.equal(response.status, 400, url);
    }
  });

  it('is only for a signed-in person', async () => {
    const response = await request('/api/v1/vacancies/link-preview', {
      method: 'POST',
      body: { url: 'https://example.com/' },
      cookie: null,
    });
    assert.equal(response.status, 401);
  });

  it('keeps the company site as its origin and gives the logo only to its owner', async () => {
    const created = await request('/api/v1/vacancies', {
      method: 'POST',
      body: {
        title: 'Frontend Developer',
        companyName: 'Polar Pay',
        companyWebsite: 'https://127.0.0.1/careers/frontend',
      },
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.company.website, 'https://127.0.0.1');
    const companyId = created.body.data.company.id as string;

    // The site is inside the server network, so no logo is fetched from it.
    const own = await request(`/api/v1/companies/${companyId}/logo`);
    assert.equal(own.status, 404);

    const other = await sessionCookie(await createUser());
    const foreign = await request(`/api/v1/companies/${companyId}/logo`, { cookie: other });
    assert.equal(foreign.status, 404);

    const cleared = await request(`/api/v1/vacancies/${created.body.data.id as string}`, {
      method: 'PATCH',
      body: { companyWebsite: null },
    });
    assert.equal(cleared.body.data.company.website, null);
  });
});
