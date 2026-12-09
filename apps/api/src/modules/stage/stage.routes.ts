import { Router } from 'express';
import { stageController } from './stage.controller.js';

export const stageRouter = Router();

stageRouter.get('/', stageController.list);
stageRouter.patch('/:stageId', stageController.rename);
