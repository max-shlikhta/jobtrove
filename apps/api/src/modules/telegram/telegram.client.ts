import { env } from '../../config/env.js';
import { AppError } from '../../shared/app-error.js';

const TIMEOUT_MS = 10_000;

// One call to the Bot API with the person's own token; Telegram's refusal of the token is theirs
// to fix, anything else is Telegram not answering.
export const telegramCall = async <T>(token: string, method: string, body: object = {}) => {
  const response = await fetch(`${env.TELEGRAM_API_URL}/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => {
    throw new AppError('BAD_GATEWAY', 'Telegram did not answer');
  });
  const payload = (await response.json().catch(() => null)) as {
    ok?: boolean;
    result?: T;
    description?: string;
  } | null;

  if (response.status === 401 || response.status === 404) {
    throw new AppError('VALIDATION_ERROR', 'Telegram does not know this bot token', [
      { path: 'token', message: 'Unknown token' },
    ]);
  }

  if (!payload?.ok || payload.result === undefined) {
    throw new AppError(
      'BAD_GATEWAY',
      `Telegram refused: ${payload?.description ?? response.status}`,
    );
  }

  return payload.result;
};
