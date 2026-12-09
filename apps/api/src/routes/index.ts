import { Router } from 'express';
import { apiTokenRouter } from '../modules/api-token/api-token.routes.js';
import { consentRouter } from '../modules/oauth/oauth.routes.js';
import { loadSession, requireUser } from '../modules/auth/auth.middleware.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { calendarRouter } from '../modules/calendar/calendar.routes.js';
import { companyRouter } from '../modules/company/company.routes.js';
import { dashboardRouter } from '../modules/dashboard/dashboard.routes.js';
import { fileUploadHandler } from '../modules/file/file.routes.js';
import { searchRouter } from '../modules/search/search.routes.js';
import { stageRouter } from '../modules/stage/stage.routes.js';
import { telegramRouter } from '../modules/telegram/telegram.routes.js';
import { vacancyRouter } from '../modules/vacancy/vacancy.routes.js';
import { requireJsonBody } from '../shared/middlewares/require-json.js';
import { verifyOrigin } from '../shared/middlewares/verify-origin.js';

export const apiRouter = Router();

apiRouter.use(verifyOrigin);
apiRouter.use(loadSession);
// A file upload is the one body that is not JSON, so it is taken before the JSON-only guard.
apiRouter.post('/vacancies/:vacancyId/files', requireUser, ...fileUploadHandler);
apiRouter.use(requireJsonBody);
apiRouter.use('/auth', authRouter);
apiRouter.use(requireUser);
apiRouter.use('/stages', stageRouter);
apiRouter.use('/vacancies', vacancyRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/calendar', calendarRouter);
apiRouter.use('/search', searchRouter);
apiRouter.use('/companies', companyRouter);
apiRouter.use('/telegram', telegramRouter);
apiRouter.use('/api-tokens', apiTokenRouter);
apiRouter.use('/oauth-requests', consentRouter);
