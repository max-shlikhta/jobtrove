import { AppError } from '../../shared/app-error.js';
import { translate } from '../../shared/i18n.js';
import { decrypt, encrypt } from '../../shared/security/secret-box.js';
import type { User } from '../auth/user.model.js';
import { userRepository } from '../auth/user.repository.js';
import { brandBotQuietly } from './telegram.avatar.js';
import { telegramCall } from './telegram.client.js';
import type { TelegramStatus, TelegramUpdate } from './telegram.types.js';

const tokenOf = (user: User) => {
  if (!user.telegramTokenEncrypted) {
    throw new AppError('CONFLICT', 'Add the bot token first');
  }

  return decrypt(user.telegramTokenEncrypted);
};

export const telegramService = {
  status: (user: User): TelegramStatus => ({
    bot: user.telegramBot,
    connected: user.telegramBot !== null && user.telegramChatId !== null,
  }),

  // The token from @BotFather: checked with Telegram, kept encrypted; the chat comes next.
  saveToken: async (user: User, token: string) => {
    const bot = await telegramCall<{ username?: string }>(token, 'getMe');
    await userRepository.update(user, {
      telegramTokenEncrypted: encrypt(token),
      telegramBot: bot.username ?? 'bot',
      telegramChatId: null,
    });
    await brandBotQuietly(token, String(user.id));
    return telegramService.status(user);
  },

  // After the person writes /start to their bot: the private chat it came from is where
  // reminders go.
  connect: async (user: User) => {
    const token = tokenOf(user);
    const updates = await telegramCall<TelegramUpdate[]>(token, 'getUpdates', {
      allowed_updates: ['message'],
    });
    const chat = updates
      .map((update) => update.message?.chat)
      .filter((found) => found?.type === 'private')
      .at(-1);

    if (!chat) {
      throw new AppError('CONFLICT', 'Write /start to the bot first');
    }

    await userRepository.update(user, { telegramChatId: String(chat.id) });
    await telegramService.send(user, translate(user.locale, 'server.telegram.connected'));
    return telegramService.status(user);
  },

  send: async (user: User, text: string) => {
    if (!user.telegramChatId) {
      throw new AppError('CONFLICT', 'Write /start to the bot first');
    }

    await telegramCall(tokenOf(user), 'sendMessage', {
      chat_id: user.telegramChatId,
      text,
      link_preview_options: { is_disabled: true },
    });
  },

  remove: async (user: User) => {
    await userRepository.update(user, {
      telegramTokenEncrypted: null,
      telegramBot: null,
      telegramChatId: null,
    });
    return telegramService.status(user);
  },
};
