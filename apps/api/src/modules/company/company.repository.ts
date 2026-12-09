import { col, fn, Op, type Transaction, where } from 'sequelize';
import { Company } from './company.model.js';

export const companyRepository = {
  // Companies are matched by name, whatever its letter case, so "Acme" and "ACME" are one.
  findOrCreate: async (userId: string, name: string, transaction: Transaction) => {
    const existing = await Company.findOne({
      where: { [Op.and]: [{ userId }, where(fn('lower', col('name')), name.toLowerCase())] },
      transaction,
    });

    return existing ?? Company.create({ userId, name }, { transaction });
  },

  // Kept as the origin only (https://acme.com): the logo lives there, not on a deep page.
  setWebsite: async (company: Company, website: string | null, transaction: Transaction) => {
    await company.update(
      { website: website === null ? null : new URL(website).origin },
      { transaction },
    );
  },
};
