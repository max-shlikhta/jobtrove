import { UniqueConstraintError } from 'sequelize';
import { env } from '../../config/env.js';
import { sequelize } from '../../database/sequelize.js';
import { AppError } from '../../shared/app-error.js';
import { hashPassword, verifyPassword } from '../../shared/security/password.js';
import { stageService } from '../stage/stage.service.js';
import { twoFactorService } from './two-factor.service.js';
import { failsWith, loginRateLimiter } from './rate-limiter.js';
import { type ClientInfo, sessionService } from './session.service.js';
import type { User } from './user.model.js';
import { userRepository } from './user.repository.js';

// Spent on unknown emails too, so the answer's timing does not tell which accounts exist.
const DUMMY_HASH =
  'scrypt$131072$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export type NewAccount = {
  email: string;
  password?: string | undefined;
  name?: string | null | undefined;
  avatarUrl?: string | null | undefined;
};

// A user and their own pipeline, together or not at all.
export const createAccount = async ({ email, password, name, avatarUrl }: NewAccount) => {
  const passwordHash = password ? await hashPassword(password) : null;

  try {
    return await sequelize.transaction(async (transaction) => {
      const user = await userRepository.create(
        { email, passwordHash, name: name ?? null, avatarUrl: avatarUrl ?? null },
        transaction,
      );
      await stageService.createDefaults(user.id, transaction);
      return user;
    });
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      throw new AppError('CONFLICT', 'An account with this email already exists', [
        { path: 'email', message: 'Already registered' },
      ]);
    }

    throw error;
  }
};

export const authService = {
  register: async (
    input: { email: string; password: string; name?: string | undefined },
    client: ClientInfo,
  ) => {
    if (env.SIGNUP !== 'open') {
      throw new AppError('FORBIDDEN', 'Sign-up is closed');
    }

    const user = await createAccount(input);
    return sessionService.create(user, client);
  },

  login: (input: { email: string; password: string }, client: ClientInfo) =>
    loginRateLimiter.run(
      [
        { key: `email:${input.email}`, max: 10 },
        { key: `ip:${client.ip ?? 'unknown'}`, max: 50 },
      ],
      async () => {
        const user = await userRepository.findByEmail(input.email);
        const valid = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_HASH);

        if (!user?.isActive || !valid) {
          throw new AppError('UNAUTHORIZED', 'Wrong email or password');
        }

        // The password is right; with two-factor on, the code comes next.
        if (twoFactorService.isOn(user)) {
          return { pending: twoFactorService.pendingFor(user) };
        }

        await userRepository.update(user, { lastLoginAt: new Date() });
        return sessionService.create(user, client);
      },
      failsWith('UNAUTHORIZED'),
      [`email:${input.email}`],
    ),

  changePassword: async (user: User, current: string | undefined, next: string) => {
    if (user.passwordHash && !(await verifyPassword(current ?? '', user.passwordHash))) {
      throw new AppError('VALIDATION_ERROR', 'Current password is wrong', [
        { path: 'currentPassword', message: 'Wrong password' },
      ]);
    }

    await sequelize.transaction(async (transaction) => {
      await userRepository.update(user, { passwordHash: await hashPassword(next) }, transaction);
      await sessionService.endAllFor(user.id, transaction);
    });
  },
};
