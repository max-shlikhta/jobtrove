import { type Request, type Response, Router } from 'express';
import { parseBody, parseId } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { toContactDto } from '../vacancy/vacancy.dto.js';
import { createContactSchema, updateContactSchema } from './contact.schema.js';
import { contactService } from './contact.service.js';

const ids = (req: Request) => ({
  vacancyId: parseId(req.params.vacancyId, 'Vacancy'),
  contactId: parseId(req.params.contactId ?? '', 'Contact'),
});

export const contactRouter = Router({ mergeParams: true });

contactRouter.post('/', async (req: Request, res: Response) => {
  const contact = await contactService.create(
    getUser(res).id,
    parseId(req.params.vacancyId, 'Vacancy'),
    parseBody(req, createContactSchema),
  );
  res.status(201).json({ data: toContactDto(contact) });
});

contactRouter.patch('/:contactId', async (req: Request, res: Response) => {
  const { vacancyId, contactId } = ids(req);
  const contact = await contactService.update(
    getUser(res).id,
    vacancyId,
    contactId,
    parseBody(req, updateContactSchema),
  );
  res.json({ data: toContactDto(contact) });
});

contactRouter.delete('/:contactId', async (req: Request, res: Response) => {
  const { vacancyId, contactId } = ids(req);
  await contactService.remove(getUser(res).id, vacancyId, contactId);
  res.status(204).end();
});
