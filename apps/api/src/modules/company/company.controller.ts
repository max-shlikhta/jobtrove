import type { Request, Response } from 'express';
import { AppError } from '../../shared/app-error.js';
import { parseId } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { companyLogo } from './company.logo.js';
import { Company } from './company.model.js';

export const companyController = {
  // The logo as a picture of our own address, so the page loads nothing from other sites.
  logo: async (req: Request, res: Response) => {
    const company = await Company.findOne({
      where: { userId: getUser(res).id, id: parseId(req.params.companyId, 'Company') },
    });

    if (!company?.website) {
      throw new AppError('NOT_FOUND', 'Logo not found');
    }

    const logo = await companyLogo(company.website);

    if (!logo) {
      res.set('cache-control', 'private, max-age=86400');
      throw new AppError('NOT_FOUND', 'Logo not found');
    }

    res.set({
      'content-type': logo.contentType,
      'cache-control': 'private, max-age=604800',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'",
    });
    res.send(Buffer.from(logo.bytes));
  },
};
