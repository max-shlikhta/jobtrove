import type { Request, Response } from 'express';
import { parseBody, parseId, parseInput } from '../../shared/http/request.js';
import { getUser } from '../auth/auth.middleware.js';
import { toVacancyDto, toVacancySummaryDto } from './vacancy.dto.js';
import { exportVacancies } from './vacancy.export.js';
import { previewLink } from './vacancy.link.js';
import {
  createVacancySchema,
  exportVacanciesSchema,
  linkPreviewSchema,
  listVacanciesSchema,
  moveVacancySchema,
  orderVacanciesSchema,
  updateVacancySchema,
} from './vacancy.schema.js';
import { vacancyService } from './vacancy.service.js';

const vacancyId = (req: Request) => parseId(req.params.vacancyId, 'Vacancy');

const answer = (
  res: Response,
  result: Awaited<ReturnType<typeof vacancyService.get>>,
  status = 200,
) => {
  res.status(status).json({ data: toVacancyDto(result.vacancy, result) });
};

export const vacancyController = {
  // What a job page says about itself, to fill the add form; nothing is saved.
  previewLink: async (req: Request, res: Response) => {
    const { url } = parseBody(req, linkPreviewSchema);
    res.json({ data: await previewLink(url) });
  },

  list: async (req: Request, res: Response) => {
    const vacancies = await vacancyService.list(
      getUser(res).id,
      parseInput(listVacanciesSchema, req.query),
    );
    res.json({ data: vacancies.map(toVacancySummaryDto), meta: { total: vacancies.length } });
  },

  exportXlsx: async (req: Request, res: Response) => {
    const { ids } = parseInput(exportVacanciesSchema, req.query);
    const user = getUser(res);
    const file = await exportVacancies(user.id, user.locale, ids);
    const day = new Date().toISOString().slice(0, 10);
    res.set({
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': `attachment; filename="jobtrove-${day}.xlsx"`,
      'cache-control': 'private, no-store',
    });
    res.send(file);
  },

  get: async (req: Request, res: Response) => {
    answer(res, await vacancyService.get(getUser(res).id, vacancyId(req)));
  },

  create: async (req: Request, res: Response) => {
    answer(
      res,
      await vacancyService.create(getUser(res).id, parseBody(req, createVacancySchema)),
      201,
    );
  },

  update: async (req: Request, res: Response) => {
    answer(
      res,
      await vacancyService.update(
        getUser(res).id,
        vacancyId(req),
        parseBody(req, updateVacancySchema),
      ),
    );
  },

  move: async (req: Request, res: Response) => {
    const { stageId, occurredAt } = parseBody(req, moveVacancySchema);
    answer(res, await vacancyService.move(getUser(res).id, vacancyId(req), stageId, occurredAt));
  },

  order: async (req: Request, res: Response) => {
    const { stageId, ids } = parseBody(req, orderVacanciesSchema);
    await vacancyService.order(getUser(res).id, stageId, ids);
    res.status(204).end();
  },

  remove: async (req: Request, res: Response) => {
    await vacancyService.remove(getUser(res).id, vacancyId(req));
    res.status(204).end();
  },
};
