import { Router } from 'express';
import { authController } from './auth.controller.js';
import { requireUser } from './auth.middleware.js';

export const authRouter = Router();

authRouter.get('/providers', authController.getProviders);
authRouter.post('/register', authController.register);
authRouter.post('/login', authController.login);
authRouter.post('/login/two-factor', authController.finishTwoFactor);
authRouter.post('/logout', authController.logout);
authRouter.get('/google', authController.startGoogle);
authRouter.get('/google/callback', authController.finishGoogle);
authRouter.get('/me', requireUser, authController.me);
authRouter.patch('/me', requireUser, authController.updateProfile);
authRouter.post('/me/password', requireUser, authController.changePassword);
authRouter.post('/me/two-factor/setup', requireUser, authController.setupTwoFactor);
authRouter.post('/me/two-factor/enable', requireUser, authController.enableTwoFactor);
authRouter.post('/me/two-factor/disable', requireUser, authController.disableTwoFactor);
