import { type Request, type Response, Router } from 'express';
import { getUser } from '../auth/auth.middleware.js';
import { dashboardService } from './dashboard.service.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', async (_req: Request, res: Response) => {
  const user = getUser(res);
  res.json({ data: await dashboardService.get(user.id, user.weeklyGoal) });
});
