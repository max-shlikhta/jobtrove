'use strict';

// Personal keys for AI agents and scripts (modules/api-token): only the SHA-256 of a key is kept,
// with the last characters to tell keys apart. Vacancies an agent adds are marked 'api'.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        CREATE TABLE api_tokens (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          name varchar(60) NOT NULL,
          token_hash char(64) NOT NULL CONSTRAINT api_tokens_token_hash_unique UNIQUE,
          token_hint varchar(8) NOT NULL,
          last_used_at timestamptz,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT api_tokens_user_id_id_unique UNIQUE (user_id, id)
        );
        ALTER TABLE vacancies DROP CONSTRAINT vacancies_added_by_check;
        ALTER TABLE vacancies ADD CONSTRAINT vacancies_added_by_check
          CHECK (added_by IN ('user', 'inbox', 'api'));
        `,
        { transaction },
      );
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        DROP TABLE api_tokens;
        UPDATE vacancies SET added_by = 'inbox' WHERE added_by = 'api';
        ALTER TABLE vacancies DROP CONSTRAINT vacancies_added_by_check;
        ALTER TABLE vacancies ADD CONSTRAINT vacancies_added_by_check
          CHECK (added_by IN ('user', 'inbox'));
        `,
        { transaction },
      );
    });
  },
};
