import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { beforeEach, describe, it } from 'node:test';
import { agentRateLimit } from '../src/modules/agent/agent.rate-limit.js';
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

  it('lists its tools and works on the key owner’s vacancies only', async () => {
    const key = await personalKey();
    const tools = await rpc(key, 'tools/list');
    const names = (tools.body.result.tools as { name: string }[]).map((tool) => tool.name);
    assert.ok(names.includes('add_vacancy_from_url'));
    assert.ok(!names.some((name) => name.startsWith('delete')));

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
