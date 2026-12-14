import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { beforeEach, describe, it } from 'node:test';
import { agentRateLimit } from '../src/modules/agent/agent.rate-limit.js';
import { apiTokenService } from '../src/modules/api-token/api-token.service.js';
import { User } from '../src/modules/auth/user.model.js';
import { OAuthClient } from '../src/modules/oauth/oauth-client.model.js';
import { oauthStore } from '../src/modules/oauth/oauth.store.js';
import { createUser, sessionCookie, setupApi } from './helpers.js';

const MCP_HEADERS = { accept: 'application/json, text/event-stream' };
const REDIRECT = 'https://claude.ai/api/mcp/auth_callback';

describe('MCP server and OAuth', () => {
  const { request } = setupApi();

  beforeEach(() => {
    agentRateLimit.clear();
    oauthStore.clear();
  });

  const rpc = (token: string, method: string, params: unknown = {}) =>
    request('/api/v1/mcp', {
      method: 'POST',
      cookie: null,
      headers: { ...MCP_HEADERS, authorization: `Bearer ${token}` },
      body: { jsonrpc: '2.0', id: 1, method, params },
    });

  const callTool = async (token: string, name: string, args: unknown) => {
    const response = await rpc(token, 'tools/call', { name, arguments: args });
    const result = response.body.result as { isError?: boolean; content: { text: string }[] };
    return { isError: result.isError === true, data: JSON.parse(result.content[0]?.text ?? '') };
  };

  const personalKey = async (cookie?: string) => {
    const created = await request('/api/v1/api-tokens', {
      method: 'POST',
      body: {},
      ...(cookie && { cookie }),
    });
    return created.body.data.token as string;
  };

  // The key an app gets once the person allows it: the only kind that may delete.
  const connectorKey = async (email = 'max@example.com') => {
    const user = await User.findOne({ where: { email } });
    assert.ok(user);
    const clientId = `client-${randomBytes(6).toString('hex')}`;
    await OAuthClient.create({ id: clientId, clientSecret: null, metadata: {} });
    return (await apiTokenService.issueForClient(user.id, clientId, 'Claude')).token;
  };

  it('gives delete tools only to a connector, never to a personal key', async () => {
    const toolNames = async (token: string) =>
      ((await rpc(token, 'tools/list')).body.result.tools as { name: string }[]).map(
        (tool) => tool.name,
      );
    const personal = await personalKey();
    const personalTools = await toolNames(personal);
    assert.ok(personalTools.includes('update_note'));
    assert.equal(
      personalTools.some((name) => name.startsWith('delete_')),
      false,
    );
    const refused = await rpc(personal, 'tools/call', {
      name: 'delete_vacancy',
      arguments: { id: '00000000-0000-4000-8000-000000000000' },
    });
    assert.equal(refused.body.result.isError, true);
    assert.ok((await toolNames(await connectorKey())).includes('delete_vacancy'));
  });

  it('lists its tools and works on the key owner’s vacancies only', async () => {
    const key = await connectorKey();
    const tools = await rpc(key, 'tools/list');
    const names = (tools.body.result.tools as { name: string }[]).map((tool) => tool.name);
    assert.ok(names.includes('add_vacancy_from_url'));
    // Deleting tools are marked destructive, so a client asks before running them.
    const listed = tools.body.result.tools as {
      name: string;
      annotations?: { destructiveHint?: boolean };
    }[];
    assert.ok(
      listed
        .filter((tool) => tool.name.startsWith('delete_'))
        .every((tool) => tool.annotations?.destructiveHint === true),
    );
    assert.ok(names.includes('delete_vacancy'));

    const added = await callTool(key, 'add_vacancy', {
      vacancy: { title: 'Frontend Engineer', companyName: 'Polar Pay' },
    });
    assert.equal(added.isError, false);
    assert.equal(added.data.addedBy, 'api');

    const moved = await callTool(key, 'move_vacancy', {
      id: added.data.id,
      stage: 'applied',
      date: '2026-11-20',
    });
    assert.equal(moved.data.stage.key, 'applied');

    const other = await personalKey(await sessionCookie(await createUser('other@example.com')));
    const theirs = await callTool(other, 'get_vacancy', { id: added.data.id });
    assert.equal(theirs.isError, true);
    assert.equal(theirs.data.code, 'NOT_FOUND');
    assert.equal((await callTool(other, 'search_vacancies', {})).data.total, 0);
  });

  it('changes everything the app can change', async () => {
    const key = await personalKey();
    const added = await callTool(key, 'add_vacancy', {
      vacancy: { title: 'Frontend Engineer', companyName: 'Polar Pay' },
    });
    const id = added.data.id as string;

    // The application is dated before the vacancy was added: the funnel still counts it.
    await callTool(key, 'move_vacancy', { id, stage: 'applied', date: '2026-11-20' });
    const overview = await callTool(key, 'get_overview', {});
    assert.equal(overview.isError, false);
    assert.equal(overview.data.funnels.all[0].stage, 'applied');
    assert.equal(overview.data.funnels.all[0].count, 1);

    const contact = await callTool(key, 'add_contact', {
      vacancyId: id,
      contact: { name: 'Olena', role: 'Recruiter' },
    });
    const changed = await callTool(key, 'update_contact', {
      vacancyId: id,
      contactId: contact.data.id,
      changes: { phone: '+380 50 123 45 67', role: null },
    });
    assert.equal(changed.data.phone, '+380 50 123 45 67');
    assert.equal(changed.data.role, null);

    const note = await callTool(key, 'add_note', { id, body: 'First' });
    const edited = await callTool(key, 'update_note', {
      vacancyId: id,
      noteId: note.data.id,
      body: 'Second',
    });
    assert.equal(edited.data.body, 'Second');

    const event = await callTool(key, 'add_event', {
      vacancyId: id,
      event: { type: 'interview', title: 'Screening call', occurredAt: '2026-11-25T10:00:00Z' },
    });
    const rated = await callTool(key, 'update_event', {
      vacancyId: id,
      eventId: event.data.id,
      changes: { rating: 4, feedback: 'Went well' },
    });
    assert.equal(rated.data.rating, 4);

    const file = await callTool(key, 'add_file', {
      vacancyId: id,
      name: 'cv.pdf',
      contentType: 'application/pdf',
      contentBase64: Buffer.from('%PDF-1.4 cv').toString('base64'),
    });
    assert.equal(file.data.size, 11);
    const renamed = await callTool(key, 'update_file', {
      vacancyId: id,
      fileId: file.data.id,
      changes: { name: 'CV 2026.pdf' },
    });
    assert.equal(renamed.data.name, 'CV 2026.pdf');

    const stage = await callTool(key, 'rename_stage', { stage: 'applied', name: 'Sent' });
    assert.equal(stage.data.name, 'Sent');
    const goal = await callTool(key, 'update_profile', { weeklyGoal: 12 });
    assert.equal(goal.data.weeklyGoal, 12);
    const found = await callTool(key, 'search_everything', { q: 'Olena' });
    assert.equal(found.data.length, 1);

    const vacancy = await callTool(key, 'get_vacancy', { id });
    assert.equal(vacancy.data.contacts.length, 1);
    assert.equal(vacancy.data.notes[0].body, 'Second');

    // Another person's key changes none of it.
    const other = await personalKey(await sessionCookie(await createUser('other3@example.com')));
    const theirs = await callTool(other, 'update_note', {
      vacancyId: id,
      noteId: note.data.id,
      body: 'Hijacked',
    });
    assert.equal(theirs.isError, true);
    assert.equal(theirs.data.code, 'NOT_FOUND');
  });

  it('deletes only on the second call, with the confirmation the first one gave', async () => {
    const key = await connectorKey();
    const added = await callTool(key, 'add_vacancy', {
      vacancy: { title: 'Backend Engineer', companyName: 'Polar Pay' },
      note: 'Keep me',
    });
    const id = added.data.id as string;
    const noteId = added.data.notes[0].id as string;

    const asked = await callTool(key, 'delete_note', { vacancyId: id, noteId });
    assert.equal(asked.isError, false);
    assert.equal(asked.data.deleted, false);
    assert.equal(asked.data.willDelete.body, 'Keep me');
    assert.equal(typeof asked.data.confirmation, 'string');
    assert.equal((await callTool(key, 'get_vacancy', { id })).data.notes.length, 1);

    const guessed = await callTool(key, 'delete_note', {
      vacancyId: id,
      noteId,
      confirmation: `${String(Date.now() + 60_000)}.made-up`,
    });
    assert.equal(guessed.isError, true);

    // A confirmation is for one record only.
    const vacancyCode = await callTool(key, 'delete_vacancy', { id });
    assert.equal(vacancyCode.data.willDelete.alsoDeletes.notes, 1);
    const wrongRecord = await callTool(key, 'delete_note', {
      vacancyId: id,
      noteId,
      confirmation: vacancyCode.data.confirmation,
    });
    assert.equal(wrongRecord.isError, true);

    // Nor does it work for another person.
    await createUser('other4@example.com');
    const other = await connectorKey('other4@example.com');
    const stranger = await callTool(other, 'delete_note', {
      vacancyId: id,
      noteId,
      confirmation: asked.data.confirmation,
    });
    assert.equal(stranger.isError, true);
    assert.equal((await callTool(key, 'get_vacancy', { id })).data.notes.length, 1);

    const deleted = await callTool(key, 'delete_note', {
      vacancyId: id,
      noteId,
      confirmation: asked.data.confirmation,
    });
    assert.equal(deleted.data.deleted, true);
    assert.equal((await callTool(key, 'get_vacancy', { id })).data.notes.length, 0);

    const gone = await callTool(key, 'delete_vacancy', {
      id,
      confirmation: vacancyCode.data.confirmation,
    });
    assert.equal(gone.data.deleted, true);
    assert.equal((await callTool(key, 'get_vacancy', { id })).data.code, 'NOT_FOUND');
  });

  it('points a client without a key to its OAuth metadata', async () => {
    const response = await request('/api/v1/mcp', {
      method: 'POST',
      cookie: null,
      headers: MCP_HEADERS,
      body: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
    });
    assert.equal(response.status, 401);
    assert.match(
      response.headers.get('www-authenticate') ?? '',
      /resource_metadata="http:\/\/localhost:38580\/\.well-known\/oauth-protected-resource\/api\/v1\/mcp"/,
    );

    const resource = await request('/.well-known/oauth-protected-resource/api/v1/mcp', {
      cookie: null,
    });
    assert.equal(resource.body.authorization_servers[0], 'http://localhost:38580');
    const server = await request('/.well-known/oauth-authorization-server', { cookie: null });
    assert.deepEqual(server.body.code_challenge_methods_supported, ['S256']);
  });

  it('connects an app after the person allows it, with PKCE and a one-time code', async () => {
    const registered = await request('/api/v1/oauth/register', {
      method: 'POST',
      cookie: null,
      body: {
        client_name: 'Claude',
        redirect_uris: [REDIRECT],
        token_endpoint_auth_method: 'none',
      },
    });
    assert.equal(registered.status, 201);
    const clientId = registered.body.client_id as string;

    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const authorize = await request(
      `/api/v1/oauth/authorize?${new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: REDIRECT,
        code_challenge: challenge,
        code_challenge_method: 'S256',
        state: 'abc',
      }).toString()}`,
      { cookie: null },
    );
    assert.equal(authorize.status, 302);
    const consentUrl = new URL(authorize.headers.get('location') ?? '');
    assert.equal(consentUrl.pathname, '/connect');
    const requestId = consentUrl.searchParams.get('request') ?? '';

    const anonymous = await request(`/api/v1/oauth-requests/${requestId}/approve`, {
      method: 'POST',
      cookie: null,
    });
    assert.equal(anonymous.status, 401);

    const consent = await request(`/api/v1/oauth-requests/${requestId}`);
    assert.equal(consent.body.data.clientName, 'Claude');
    const approved = await request(`/api/v1/oauth-requests/${requestId}/approve`, {
      method: 'POST',
    });
    const back = new URL(approved.body.data.redirectUrl as string);
    assert.equal(back.searchParams.get('state'), 'abc');
    const code = back.searchParams.get('code') ?? '';

    const exchange = (codeVerifier: string) =>
      fetchForm('/api/v1/oauth/token', {
        grant_type: 'authorization_code',
        code,
        code_verifier: codeVerifier,
        client_id: clientId,
        redirect_uri: REDIRECT,
      });

    assert.equal((await exchange('wrong-verifier-that-is-long-enough-1234567890')).status, 400);
    const token = await exchange(verifier);
    assert.equal(token.status, 200);
    const accessToken = (token.body as { access_token: string }).access_token;
    assert.equal((await exchange(verifier)).status, 400);

    assert.equal((await callTool(accessToken, 'list_stages', {})).isError, false);
    const keys = await request('/api/v1/api-tokens');
    assert.equal(keys.body.data[0].name, 'Claude');
    assert.equal(keys.body.data[0].viaOAuth, true);
    // A connector's key has no end, and works only on the MCP endpoint.
    assert.equal(keys.body.data[0].expiresAt, null);
    const rest = await request('/api/v1/agent/me', {
      cookie: null,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    assert.equal(rest.status, 401);
    assert.match(rest.body.error.message, /MCP/);
  });

  // The token endpoint takes a form, as OAuth requires.
  const fetchForm = async (path: string, form: Record<string, string>) => {
    const response = await request(path, {
      method: 'POST',
      cookie: null,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      rawBody: new URLSearchParams(form).toString(),
    });
    return response;
  };
});
