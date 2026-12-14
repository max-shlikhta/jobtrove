import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import express, { type Request, type Response, Router } from 'express';
import { appUrlFor } from '../../shared/http/app-url.js';
import { getUser } from '../auth/auth.middleware.js';
import { AGENT_BODY_LIMIT, apiTokenAuth } from '../agent/agent.auth.js';
import { resourceMetadataUrl } from '../oauth/oauth.routes.js';
import { createMcpServer } from './mcp.server.js';

// The MCP server over Streamable HTTP, stateless: every request carries the key and gets a fresh
// server, so nothing about a client is kept between requests.
export const mcpRouter = Router();

// Without a key, an OAuth client is told where to learn how to sign the person in.
mcpRouter.use(
  apiTokenAuth({ challenge: (req) => `Bearer resource_metadata="${resourceMetadataUrl(req)}"` }),
);
mcpRouter.use(express.json({ limit: AGENT_BODY_LIMIT }));

mcpRouter.post('/', async (req: Request, res: Response) => {
  const server = createMcpServer({
    userId: getUser(res).id,
    appUrl: appUrlFor(req),
    limitKey: res.locals.apiToken?.id ?? getUser(res).id,
    locale: getUser(res).locale,
    canDelete: res.locals.apiToken?.oauthClientId != null,
  });
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.on('close', () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

// No server-sent stream and no sessions to end in stateless mode.
mcpRouter.all('/', (_req: Request, res: Response) => {
  res
    .status(405)
    .set('allow', 'POST')
    .json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null });
});
