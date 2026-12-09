import { Router } from 'express';
import { contactRouter } from '../contact/contact.routes.js';
import { fileRouter } from '../file/file.routes.js';
import { noteRouter } from '../note/note.routes.js';
import { timelineRouter } from '../timeline/timeline.routes.js';
import { vacancyController } from './vacancy.controller.js';

export const vacancyRouter = Router();

vacancyRouter.get('/', vacancyController.list);
vacancyRouter.get('/export.xlsx', vacancyController.exportXlsx);
vacancyRouter.post('/', vacancyController.create);
vacancyRouter.post('/link-preview', vacancyController.previewLink);
vacancyRouter.post('/order', vacancyController.order);
vacancyRouter.get('/:vacancyId', vacancyController.get);
vacancyRouter.patch('/:vacancyId', vacancyController.update);
vacancyRouter.post('/:vacancyId/stage', vacancyController.move);
vacancyRouter.delete('/:vacancyId', vacancyController.remove);
vacancyRouter.use('/:vacancyId/events', timelineRouter);
vacancyRouter.use('/:vacancyId/notes', noteRouter);
vacancyRouter.use('/:vacancyId/contacts', contactRouter);
vacancyRouter.use('/:vacancyId/files', fileRouter);
