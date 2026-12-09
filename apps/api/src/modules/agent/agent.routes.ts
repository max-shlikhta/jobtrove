import { type Request, type Response, Router } from 'express';
import { appUrlFor } from '../../shared/http/app-url.js';
import { notFoundHandler } from '../../shared/middlewares/not-found.js';
import { requireJsonBody } from '../../shared/middlewares/require-json.js';
import { requireApiToken } from './agent.auth.js';
import { agentController } from './agent.controller.js';
import { agentOpenApi } from './agent.openapi.js';

// The API for AI agents and scripts, signed in with a personal key (Profile > Integrations).
// It is mounted before the app's own API, which it never falls through to.
export const agentRouter = Router();

// Public, so an agent can learn the API before it has the key in hand.
agentRouter.get('/openapi.json', (req: Request, res: Response) => {
  res.json(agentOpenApi(`${appUrlFor(req)}/api/v1/agent`));
});

agentRouter.use(requireApiToken);
agentRouter.use(requireJsonBody);
agentRouter.get('/me', agentController.me);
agentRouter.get('/stages', agentController.stages);
agentRouter.get('/vacancies', agentController.list);
agentRouter.post('/vacancies', agentController.create);
agentRouter.post('/vacancies/from-url', agentController.createFromUrl);
agentRouter.post('/link-preview', agentController.previewLink);
agentRouter.get('/vacancies/:vacancyId', agentController.get);
agentRouter.patch('/vacancies/:vacancyId', agentController.update);
agentRouter.post('/vacancies/:vacancyId/stage', agentController.move);
agentRouter.post('/vacancies/:vacancyId/notes', agentController.addNote);
agentRouter.use(notFoundHandler);
