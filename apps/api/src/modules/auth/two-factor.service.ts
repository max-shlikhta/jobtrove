import { AppError } from '../../shared/app-error.js';
import { decrypt, encrypt, sign, unsign } from '../../shared/security/secret-box.js';
import { newTotpSecret, otpauthUrl, verifyTotp } from '../../shared/security/totp.js';
import type { ClientInfo } from './session.service.js';
import { sessionService } from './session.service.js';
import { failsWith, loginRateLimiter } from './rate-limiter.js';
import type { User } from './user.model.js';
import { userRepository } from './user.repository.js';

// A password or Google sign-in of an account with two-factor on is held for this long while the
// code is typed.
export const PENDING_TTL_MS = 5 * 60 * 1000;

const wrongCode = () =>
  new AppError('UNAUTHORIZED', 'Wrong code', [{ path: 'code', message: 'Wrong code' }]);

// Checks a code against the account's secret and remembers its step.
const accept = async (user: User, code: string) => {
  if (!user.totpSecretEncrypted) {
    throw wrongCode();
  }

  const step = verifyTotp(decrypt(user.totpSecretEncrypted), code, user.totpLastStep);

  if (step === null) {
    throw wrongCode();
  }

  await userRepository.update(user, { totpLastStep: step });
};

export const twoFactorService = {
  isOn: (user: User) => user.totpEnabledAt !== null && user.totpSecretEncrypted !== null,

  // A new secret for the authenticator app; it counts only after a code from it is confirmed.
  setup: async (user: User) => {
    if (twoFactorService.isOn(user)) {
      throw new AppError('CONFLICT', 'Two-factor sign-in is already on');
    }

    const secret = newTotpSecret();
    await userRepository.update(user, {
      totpSecretEncrypted: encrypt(secret),
      totpEnabledAt: null,
      totpLastStep: null,
    });
    return { secret, url: otpauthUrl(secret, user.email) };
  },

  enable: async (user: User, code: string) => {
    if (twoFactorService.isOn(user)) {
      throw new AppError('CONFLICT', 'Two-factor sign-in is already on');
    }

    await accept(user, code);
    await userRepository.update(user, { totpEnabledAt: new Date() });
  },

  disable: async (user: User, code: string) => {
    if (!twoFactorService.isOn(user)) {
      return;
    }

    await accept(user, code);
    await userRepository.update(user, {
      totpSecretEncrypted: null,
      totpEnabledAt: null,
      totpLastStep: null,
    });
  },

  // A signed note that the password (or Google) part is done, for the code step that follows.
  pendingFor: (user: User) => sign(`2fa.${user.id}.${String(Date.now() + PENDING_TTL_MS)}`),

  finish: (pending: string, code: string, client: ClientInfo) => {
    const [kind, userId, expires] = unsign(pending)?.split('.') ?? [];

    if (kind !== '2fa' || !userId || Number(expires) < Date.now()) {
      throw new AppError('UNAUTHORIZED', 'Sign in again', [
        { path: 'pending', message: 'Expired' },
      ]);
    }

    return loginRateLimiter.run(
      [{ key: `2fa:${userId}`, max: 5 }],
      async () => {
        const user = await userRepository.findById(userId);

        if (!user?.isActive || !twoFactorService.isOn(user)) {
          throw wrongCode();
        }

        await accept(user, code);
        await userRepository.update(user, { lastLoginAt: new Date() });
        return sessionService.create(user, client);
      },
      failsWith('UNAUTHORIZED'),
      [`2fa:${userId}`],
    );
  },
};
