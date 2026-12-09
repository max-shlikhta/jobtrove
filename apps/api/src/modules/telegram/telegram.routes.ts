import { Router } from 'express';
import { telegramController } from './telegram.controller.js';

export const telegramRouter = Router();

telegramRouter.get('/', telegramController.status);
telegramRouter.post('/', telegramController.saveToken);
telegramRouter.post('/connect', telegramController.connect);
telegramRouter.post('/test', telegramController.test);
telegramRouter.delete('/', telegramController.remove);
