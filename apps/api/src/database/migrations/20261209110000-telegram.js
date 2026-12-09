'use strict';

// Reminders in Telegram through the person's own bot: its token (encrypted), its name, the chat
// it writes to, and which reminders went out so none is sent twice.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        ALTER TABLE users ADD COLUMN telegram_token_encrypted text;
        ALTER TABLE users ADD COLUMN telegram_bot varchar(64);
        ALTER TABLE users ADD COLUMN telegram_chat_id varchar(32);
        CREATE TABLE telegram_reminders (
          user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          key varchar(200) NOT NULL,
          sent_at timestamptz NOT NULL DEFAULT now(),
          PRIMARY KEY (user_id, key)
        );
        `,
        { transaction },
      );
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        DROP TABLE telegram_reminders;
        ALTER TABLE users DROP COLUMN telegram_token_encrypted;
        ALTER TABLE users DROP COLUMN telegram_bot;
        ALTER TABLE users DROP COLUMN telegram_chat_id;
        `,
        { transaction },
      );
    });
  },
};
