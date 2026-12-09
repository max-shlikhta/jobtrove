import { readFile } from 'node:fs/promises';
import { Op } from 'sequelize';
import { env } from '../../config/env.js';
import { logger, serializeError } from '../../shared/logger.js';
import { decrypt } from '../../shared/security/secret-box.js';
import { User } from '../auth/user.model.js';
import { telegramCall } from './telegram.client.js';

// The app's logo, square, for the bot's round picture in Telegram (apps/api/assets).
const AVATAR = new URL('../../../assets/telegram-avatar.jpg', import.meta.url);
const UPLOAD_TIMEOUT_MS = 20_000;

// Gives the person's bot the Jobtrove logo, but only while it has no picture: one they set in
// @BotFather stays. True when the logo was set.
export const brandBot = async (token: string) => {
  const me = await telegramCall<{ id: number }>(token, 'getMe');
  const photos = await telegramCall<{ total_count: number }>(token, 'getUserProfilePhotos', {
    user_id: me.id,
    limit: 1,
  });

  if (photos.total_count > 0) {
    return false;
  }

  const form = new FormData();
  form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }));
  form.append('avatar', new Blob([await readFile(AVATAR)], { type: 'image/jpeg' }), 'jobtrove.jpg');
  const response = await fetch(`${env.TELEGRAM_API_URL}/bot${token}/setMyProfilePhoto`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
  });
  const payload = (await response.json().catch(() => null)) as {
    ok?: boolean;
    description?: string;
  } | null;

  if (!payload?.ok) {
    throw new Error(`Telegram refused the picture: ${payload?.description ?? response.status}`);
  }

  return true;
};

// The logo is a nicety: a failure is logged and never stops connecting the bot.
export const brandBotQuietly = async (token: string, userId?: string) => {
  try {
    if (await brandBot(token)) {
      logger.info('Telegram bot got the Jobtrove picture', { userId });
    }
  } catch (error) {
    logger.warn('Telegram bot picture not set', { userId, error: serializeError(error) });
  }
};

// For bots connected before the logo existed: run once when the API starts.
export const brandConnectedBots = async () => {
  const users = await User.findAll({ where: { telegramTokenEncrypted: { [Op.ne]: null } } });

  for (const user of users) {
    if (user.telegramTokenEncrypted) {
      await brandBotQuietly(decrypt(user.telegramTokenEncrypted), String(user.id));
    }
  }
};
