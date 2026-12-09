import { type Request, type Response, Router } from 'express';
import { parseInput } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { searchSchema } from './search.schema.js';
import { searchService } from './search.service.js';

export const searchRouter = Router();

searchRouter.get('/', async (req: Request, res: Response) => {
  const { q } = parseInput(searchSchema, req.query);
  const hits = await searchService.search(getUser(res).id, q);
  res.json({ data: hits, meta: { total: hits.length } });
});
