import express, { type Request, type Response, Router } from 'express';
import { appUrlFor } from '../../shared/http/app-url.js';
import { notFoundHandler } from '../../shared/middlewares/not-found.js';
import { requireJsonBody } from '../../shared/middlewares/require-json.js';
import { AGENT_BODY_LIMIT, requireApiToken } from './agent.auth.js';
import { agentController } from './agent.controller.js';
import { agentOpenApi } from './agent.openapi.js';

// The API for AI agents and scripts, signed in with a short-lived personal key (Profile > AI
// integrations). It is mounted before the app's own API, which it never falls through to.
// It deletes nothing: deleting is only for MCP, where each deletion needs the person's yes.
export const agentRouter = Router();

// Public, so an agent can learn the API before it has the key in hand.
agentRouter.get('/openapi.json', (req: Request, res: Response) => {
  res.json(agentOpenApi(`${appUrlFor(req)}/api/v1/agent`));
});

agentRouter.use(requireApiToken);
agentRouter.use(requireJsonBody);
agentRouter.use(express.json({ limit: AGENT_BODY_LIMIT }));
agentRouter.get('/me', agentController.me);
agentRouter.get('/stages', agentController.stages);
agentRouter.patch('/stages/:stage', agentController.renameStage);
agentRouter.put('/stages/:stage/order', agentController.order);
agentRouter.get('/overview', agentController.overview);
agentRouter.get('/calendar', agentController.calendar);
agentRouter.get('/search', agentController.search);
agentRouter.get('/profile', agentController.profile);
agentRouter.patch('/profile', agentController.updateProfile);
agentRouter.get('/vacancies', agentController.list);
agentRouter.post('/vacancies', agentController.create);
agentRouter.post('/vacancies/from-url', agentController.createFromUrl);
agentRouter.post('/link-preview', agentController.previewLink);
agentRouter.get('/vacancies/:vacancyId', agentController.get);
agentRouter.patch('/vacancies/:vacancyId', agentController.update);
agentRouter.post('/vacancies/:vacancyId/stage', agentController.move);
agentRouter.post('/vacancies/:vacancyId/notes', agentController.addNote);
agentRouter.patch('/vacancies/:vacancyId/notes/:noteId', agentController.updateNote);
agentRouter.post('/vacancies/:vacancyId/contacts', agentController.addContact);
agentRouter.patch('/vacancies/:vacancyId/contacts/:contactId', agentController.updateContact);
agentRouter.post('/vacancies/:vacancyId/events', agentController.addEvent);
agentRouter.patch('/vacancies/:vacancyId/events/:eventId', agentController.updateEvent);
agentRouter.post('/vacancies/:vacancyId/files', agentController.addFile);
agentRouter.patch('/vacancies/:vacancyId/files/:fileId', agentController.updateFile);
agentRouter.use(notFoundHandler);
