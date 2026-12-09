import { type Request, type Response, Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../shared/app-error.js';
import { parseBody, parseId } from '../../shared/http/request.js';
import { email, httpUrl, text } from '../../shared/schemas.js';
import { getUser } from '../auth/auth.middleware.js';
import { toContactDto } from '../vacancy/vacancy.dto.js';
import { vacancyService } from '../vacancy/vacancy.service.js';
import { VacancyContact } from './contact.model.js';

const fields = {
  name: text(120),
  role: text(120).nullable(),
  email: email.nullable(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{5,40}$/)
    .nullable(),
  link: httpUrl(1024).nullable(),
};

const createSchema = z.strictObject({
  ...fields,
  role: fields.role.optional(),
  email: fields.email.optional(),
  phone: fields.phone.optional(),
  link: fields.link.optional(),
});

const updateSchema = z
  .strictObject(fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to change');

const findContact = async (req: Request, res: Response) => {
  const contact = await VacancyContact.findOne({
    where: {
      userId: getUser(res).id,
      vacancyId: parseId(req.params.vacancyId, 'Vacancy'),
      id: parseId(req.params.contactId, 'Contact'),
    },
  });

  if (!contact) {
    throw new AppError('NOT_FOUND', 'Contact not found');
  }

  return contact;
};

export const contactRouter = Router({ mergeParams: true });

contactRouter.post('/', async (req: Request, res: Response) => {
  const userId = getUser(res).id;
  const vacancy = await vacancyService.findOwned(userId, parseId(req.params.vacancyId, 'Vacancy'));
  const contact = await VacancyContact.create({
    userId,
    vacancyId: vacancy.id,
    ...parseBody(req, createSchema),
  });
  res.status(201).json({ data: toContactDto(contact) });
});

contactRouter.patch('/:contactId', async (req: Request, res: Response) => {
  const contact = await findContact(req, res);
  res.json({ data: toContactDto(await contact.update(parseBody(req, updateSchema))) });
});

contactRouter.delete('/:contactId', async (req: Request, res: Response) => {
  await (await findContact(req, res)).destroy();
  res.status(204).end();
});
