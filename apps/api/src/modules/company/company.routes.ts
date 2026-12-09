import { Router } from 'express';
import { companyController } from './company.controller.js';

export const companyRouter = Router();

companyRouter.get('/:companyId/logo', companyController.logo);
