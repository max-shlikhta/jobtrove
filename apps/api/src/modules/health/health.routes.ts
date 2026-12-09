import { type Request, type Response, Router } from 'express';
import { sequelize } from '../../database/sequelize.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req: Request, res: Response) => {
  await sequelize.query('SELECT 1');
  res.json({ data: { status: 'ok' } });
});
