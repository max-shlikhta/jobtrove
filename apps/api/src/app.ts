import express from 'express';
import { env } from './config/env.js';
import { agentRouter } from './modules/agent/agent.routes.js';
import { calendarFeedRouter } from './modules/calendar/calendar.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { oauthRouter, wellKnownRouter } from './modules/oauth/oauth.routes.js';
import { mcpRouter } from './modules/mcp/mcp.routes.js';
import { apiRouter } from './routes/index.js';
import { errorHandler } from './shared/middlewares/error-handler.js';
import { notFoundHandler } from './shared/middlewares/not-found.js';
import { requestLogger } from './shared/middlewares/request-logger.js';

export const createApp = () => {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(requestLogger);
  app.use(express.json({ limit: '1mb' }));

  app.use('/health', healthRouter);
  // The calendar feed is read by calendar apps without a session or an Origin.
  app.use('/api/v1/calendar/feed', calendarFeedRouter);
  // AI agents sign in with a personal key instead of the session cookie.
  app.use('/api/v1/agent', agentRouter);
  app.use('/api/v1/mcp', mcpRouter);
  // OAuth for MCP connectors (Claude, ChatGPT): discovery, registration, sign-in, token.
  app.use('/.well-known', wellKnownRouter);
  app.use('/api/v1/oauth', oauthRouter);
  app.use('/api/v1', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
