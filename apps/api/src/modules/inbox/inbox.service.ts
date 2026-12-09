import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/app-error.js';
import { formatZodIssues } from '../../shared/http/request.js';
import { logger, serializeError } from '../../shared/logger.js';
import { userRepository } from '../auth/user.repository.js';
import { importVacancy } from '../vacancy/vacancy.import.js';
import { type InboxFile, inboxFileSchema } from './inbox.schema.js';

// A file still being written is left for the next pass.
const SETTLE_MS = 1000;
const PROCESSED = 'processed';
const FAILED = 'failed';

export type InboxResult =
  | { file: string; status: 'created'; vacancyId: string }
  | { file: string; status: 'failed'; reason: string };

const ownerOf = async (file: InboxFile) => {
  const email = file.user ?? env.INBOX_USER_EMAIL;
  const user = email ? await userRepository.findByEmail(email) : await userRepository.findSole();

  if (!user?.isActive) {
    throw new AppError(
      'NOT_FOUND',
      email
        ? `No active account with ${email}`
        : 'Several accounts: name one in "user" or set INBOX_USER_EMAIL',
    );
  }

  return user;
};

const importFile = async (file: InboxFile) =>
  importVacancy((await ownerOf(file)).id, file, 'inbox');

const describe = (error: unknown) => {
  if (error instanceof AppError) {
    const details = error.details?.map((d) => `${d.path}: ${d.message}`).join('; ');
    return details ? `${error.message} (${details})` : error.message;
  }

  return error instanceof Error ? error.message : String(error);
};

const processOne = async (name: string): Promise<InboxResult> => {
  const path = join(env.INBOX_DIR, name);

  try {
    const raw: unknown = JSON.parse(await readFile(path, 'utf8'));
    const parsed = inboxFileSchema.safeParse(raw);

    if (!parsed.success) {
      throw new AppError('VALIDATION_ERROR', 'Invalid inbox file', formatZodIssues(parsed.error));
    }

    const vacancyId = await importFile(parsed.data);
    await rename(path, join(env.INBOX_DIR, PROCESSED, name));
    logger.info('Inbox file imported', { file: name, vacancyId });
    return { file: name, status: 'created', vacancyId };
  } catch (error) {
    const reason = describe(error);
    logger.warn('Inbox file rejected', { file: name, reason });
    await rename(path, join(env.INBOX_DIR, FAILED, name));
    await writeFile(join(env.INBOX_DIR, FAILED, `${name}.error.txt`), `${reason}\n`);
    return { file: name, status: 'failed', reason };
  }
};

let running = false;

export const inboxService = {
  // One pass over the folder; files go one at a time, in name order.
  processPending: async (): Promise<InboxResult[]> => {
    if (running) {
      return [];
    }

    running = true;

    try {
      await mkdir(join(env.INBOX_DIR, PROCESSED), { recursive: true });
      await mkdir(join(env.INBOX_DIR, FAILED), { recursive: true });
      const names = (await readdir(env.INBOX_DIR)).filter(
        (name) => name.endsWith('.json') && !name.startsWith('.'),
      );
      const results: InboxResult[] = [];

      for (const name of names.sort()) {
        const { mtimeMs } = await stat(join(env.INBOX_DIR, name));

        if (Date.now() - mtimeMs >= SETTLE_MS) {
          results.push(await processOne(name));
        }
      }

      return results;
    } finally {
      running = false;
    }
  },

  start: () => {
    if (env.INBOX_POLL_SECONDS === 0) {
      return undefined;
    }

    const tick = () => {
      inboxService.processPending().catch((error: unknown) => {
        logger.error('Inbox pass failed', { error: serializeError(error) });
      });
    };

    tick();
    const timer = setInterval(tick, env.INBOX_POLL_SECONDS * 1000);
    timer.unref();
    return () => {
      clearInterval(timer);
    };
  },
};
