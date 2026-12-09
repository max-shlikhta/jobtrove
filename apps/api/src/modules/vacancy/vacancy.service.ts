import {
  cast,
  col,
  Op,
  type Order,
  type Transaction,
  UniqueConstraintError,
  where,
} from 'sequelize';
import { sequelize } from '../../database/sequelize.js';
import { AppError } from '../../shared/app-error.js';
import { userRepository } from '../auth/user.repository.js';
import { Company } from '../company/company.model.js';
import { companyRepository } from '../company/company.repository.js';
import { VacancyContact } from '../contact/contact.model.js';
import { FILE_LIST_ATTRIBUTES, VacancyFile } from '../file/file.model.js';
import { VacancyNote } from '../note/note.model.js';
import { Stage } from '../stage/stage.model.js';
import { stageName, stageService } from '../stage/stage.service.js';
import { VacancyEvent } from '../timeline/timeline.model.js';
import { type AddedBy, Vacancy } from './vacancy.model.js';
import type { CreateVacancyInput, UpdateVacancyInput } from './vacancy.schema.js';
import { sourceFromUrl } from './vacancy.source.js';

const withCompany = { model: Company, as: 'company' };

// The web app shows who added it from this text (lib/events.ts), so it stays as it is.
const CREATED_TITLES: Record<AddedBy, string> = {
  user: 'Added',
  inbox: 'Added from the inbox',
  api: 'Added by an AI agent',
};

// A board column's order: as the person put it, cards not placed yet (new, just moved) on top,
// then the starred and the latest moved.
const BOARD_ORDER: Order = [
  ['boardRank', 'ASC NULLS FIRST'],
  ['priority', 'DESC'],
  ['stageChangedAt', 'DESC'],
];

// The dates on the vacancy row follow its timeline, so a corrected date anywhere in the history
// (an old application added today, a move dated last week) shows everywhere: the board, the
// dashboard, "no reply for N days".
const syncDates = async (vacancy: Vacancy, transaction: Transaction) => {
  const [events, stages] = await Promise.all([
    VacancyEvent.findAll({
      where: { userId: vacancy.userId, vacancyId: vacancy.id },
      order: [
        ['occurredAt', 'ASC'],
        ['createdAt', 'ASC'],
      ],
      transaction,
    }),
    Stage.findAll({ where: { userId: vacancy.userId }, transaction }),
  ]);
  const stageById = new Map(stages.map((stage) => [stage.id, stage]));
  const appliedPosition = stages.find((stage) => stage.key === 'applied')?.position;
  const moves = events.filter((event) => event.type === 'created' || event.type === 'stage');
  const created = events.find((event) => event.type === 'created');
  const intoCurrent = moves.filter((event) => event.stageId === vacancy.stageId).at(-1);
  // Reaching "applied" or any stage after it means the application went out, even when the
  // person skipped straight to a later stage.
  const applied = events.find((event) => {
    if (event.type === 'applied') {
      return true;
    }

    const stage = event.stageId ? stageById.get(event.stageId) : undefined;
    return (
      (event.type === 'created' || event.type === 'stage') &&
      stage !== undefined &&
      stage.kind !== 'archived' &&
      appliedPosition !== undefined &&
      stage.position >= appliedPosition
    );
  });

  await vacancy.update(
    {
      ...(created && { savedAt: created.occurredAt }),
      ...(intoCurrent && { stageChangedAt: intoCurrent.occurredAt }),
      appliedAt: applied?.occurredAt ?? null,
    },
    { transaction },
  );
};

const rethrowDuplicateUrl = (error: unknown): never => {
  if (error instanceof UniqueConstraintError) {
    throw new AppError('CONFLICT', 'This vacancy is already saved', [
      { path: 'url', message: 'Already saved' },
    ]);
  }

  throw error;
};

// The row itself, locked when the caller is about to change it.
const findOwned = async (userId: string, id: string, transaction?: Transaction) => {
  const vacancy = await Vacancy.findOne({
    where: { userId, id },
    transaction,
    ...(transaction && { lock: true }),
  });

  if (!vacancy) {
    throw new AppError('NOT_FOUND', 'Vacancy not found');
  }

  return vacancy;
};

export const vacancyService = {
  findOwned,
  syncDates,

  list: (userId: string, filter: { stageId?: string | undefined; q?: string | undefined }) => {
    const pattern = filter.q ? `%${filter.q.replace(/[\\%_]/g, '\\$&')}%` : undefined;

    return Vacancy.findAll({
      where: {
        userId,
        ...(filter.stageId && { stageId: filter.stageId }),
        ...(pattern && {
          [Op.or]: [
            { title: { [Op.iLike]: pattern } },
            where(col('company.name'), Op.iLike, pattern),
            // The stack is a JSON list: its text form is enough to find a technology in it.
            where(cast(col('Vacancy.stack'), 'text'), Op.iLike, pattern),
          ],
        }),
      },
      include: [withCompany],
      // As the person ordered their board; cards not placed yet (new, just moved) on top.
      order: BOARD_ORDER,
    });
  },

  get: async (userId: string, id: string) => {
    const vacancy = await Vacancy.findOne({ where: { userId, id }, include: [withCompany] });

    if (!vacancy) {
      throw new AppError('NOT_FOUND', 'Vacancy not found');
    }

    const [events, notes, contacts, files] = await Promise.all([
      VacancyEvent.findAll({
        where: { userId, vacancyId: id },
        order: [
          ['occurredAt', 'DESC'],
          ['createdAt', 'DESC'],
        ],
      }),
      VacancyNote.findAll({ where: { userId, vacancyId: id }, order: [['createdAt', 'DESC']] }),
      VacancyContact.findAll({ where: { userId, vacancyId: id }, order: [['createdAt', 'ASC']] }),
      VacancyFile.findAll({
        where: { userId, vacancyId: id },
        attributes: [...FILE_LIST_ATTRIBUTES],
        order: [['sentAt', 'DESC']],
      }),
    ]);

    return { vacancy, events, notes, contacts, files };
  },

  create: async (
    userId: string,
    input: CreateVacancyInput,
    addedBy: AddedBy = 'user',
    savedAt = new Date(),
  ) => {
    const { companyName, companyWebsite, stageId, ...fields } = input;

    const id = await sequelize
      .transaction(async (transaction) => {
        const stage = stageId
          ? await stageService.get(userId, stageId, transaction)
          : await stageService.first(userId, transaction);
        const company = await companyRepository.findOrCreate(userId, companyName, transaction);

        if (companyWebsite !== undefined) {
          await companyRepository.setWebsite(company, companyWebsite, transaction);
        }

        const vacancy = await Vacancy.create(
          {
            ...fields,
            userId,
            companyId: company.id,
            stageId: stage.id,
            source: fields.source ?? sourceFromUrl(fields.url),
            addedBy,
            savedAt,
            stageChangedAt: savedAt,
          },
          { transaction },
        );
        await VacancyEvent.create(
          {
            userId,
            vacancyId: vacancy.id,
            type: 'created',
            title: CREATED_TITLES[addedBy],
            details: vacancy.source,
            occurredAt: savedAt,
            stageId: stage.id,
          },
          { transaction },
        );
        await syncDates(vacancy, transaction);
        return vacancy.id;
      })
      .catch(rethrowDuplicateUrl);

    return vacancyService.get(userId, id);
  },

  update: async (userId: string, id: string, input: UpdateVacancyInput) => {
    const { companyName, companyWebsite, ...fields } = input;

    await sequelize
      .transaction(async (transaction) => {
        const vacancy = await findOwned(userId, id, transaction);
        const company = companyName
          ? await companyRepository.findOrCreate(userId, companyName, transaction)
          : undefined;
        const urlChanged = fields.url !== undefined && fields.url !== vacancy.url;
        const owner =
          company ??
          (await Company.findOne({ where: { userId, id: vacancy.companyId }, transaction }));

        if (companyWebsite !== undefined && owner) {
          await companyRepository.setWebsite(owner, companyWebsite, transaction);
        }

        await vacancy.update(
          {
            ...fields,
            ...(company && { companyId: company.id }),
            ...(urlChanged && fields.source === undefined && { source: sourceFromUrl(fields.url) }),
          },
          { transaction },
        );
      })
      .catch(rethrowDuplicateUrl);

    return vacancyService.get(userId, id);
  },

  // A move is written to the timeline, dated now or when it really happened; the first move to
  // "applied" or past it dates the application.
  move: async (userId: string, id: string, stageId: string, occurredAt = new Date()) => {
    await sequelize.transaction(async (transaction) => {
      const vacancy = await findOwned(userId, id, transaction);
      const stage = await stageService.get(userId, stageId, transaction);

      if (vacancy.stageId === stage.id) {
        return;
      }

      await vacancy.update({ stageId: stage.id, boardRank: null }, { transaction });
      await VacancyEvent.create(
        {
          userId,
          vacancyId: vacancy.id,
          type: 'stage',
          title: stageName(stage, await userRepository.localeOf(userId, transaction)),
          occurredAt,
          stageId: stage.id,
        },
        { transaction },
      );
      await syncDates(vacancy, transaction);
    });

    return vacancyService.get(userId, id);
  },

  // The column's cards take the order given; any of its cards left out (hidden by a filter) keep
  // their order below them.
  order: async (userId: string, stageId: string, ids: string[]) => {
    await sequelize.transaction(async (transaction) => {
      const stage = await stageService.get(userId, stageId, transaction);
      const column = await Vacancy.findAll({
        where: { userId, stageId: stage.id },
        order: BOARD_ORDER,
        transaction,
      });
      const inColumn = new Set(column.map((vacancy) => vacancy.id));
      const stranger = ids.find((id) => !inColumn.has(id));

      if (stranger) {
        throw new AppError('VALIDATION_ERROR', 'A vacancy is not in this stage', [
          { path: 'ids', message: `Vacancy ${stranger} is not in this stage` },
        ]);
      }

      const given = [...new Set(ids)];
      const byId = new Map(column.map((vacancy) => [vacancy.id, vacancy]));
      const ordered = [
        ...given.flatMap((id) => byId.get(id) ?? []),
        ...column.filter((vacancy) => !given.includes(vacancy.id)),
      ];

      // One after another: a transaction holds a single connection.
      for (const [rank, vacancy] of ordered.entries()) {
        if (vacancy.boardRank !== rank) {
          await vacancy.update({ boardRank: rank }, { transaction });
        }
      }
    });
  },

  remove: async (userId: string, id: string) => {
    await sequelize.transaction(async (transaction) => {
      const vacancy = await findOwned(userId, id, transaction);
      await vacancy.destroy({ transaction });
    });
  },
};
