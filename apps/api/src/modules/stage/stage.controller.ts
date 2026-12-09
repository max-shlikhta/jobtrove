import type { RequestHandler } from 'express';
import { z } from 'zod';
import { parseBody, parseId } from '../../shared/http/request.js';
import { text } from '../../shared/schemas.js';
import { getUser } from '../auth/auth.middleware.js';
import { stageService, toStageDto } from './stage.service.js';

const renameSchema = z.strictObject({ name: text(60).nullable() });

export const stageController = {
  list: (async (_req, res) => {
    const user = getUser(res);
    const stages = await stageService.list(user.id);
    res.json({ data: stages.map((stage) => toStageDto(stage, user.locale)) });
  }) satisfies RequestHandler,

  rename: (async (req, res) => {
    const user = getUser(res);
    const stage = await stageService.rename(
      user.id,
      parseId(req.params.stageId, 'Stage'),
      parseBody(req, renameSchema),
    );
    res.json({ data: toStageDto(stage, user.locale) });
  }) satisfies RequestHandler,
};
