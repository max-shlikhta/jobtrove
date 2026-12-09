export type TelegramUpdate = {
  update_id: number;
  message?: { chat: { id: number; type: string }; text?: string; date: number };
};

export type TelegramStatus = {
  // The bot's @name once a token is saved; connected once it knows the chat to write to.
  bot: string | null;
  connected: boolean;
};
