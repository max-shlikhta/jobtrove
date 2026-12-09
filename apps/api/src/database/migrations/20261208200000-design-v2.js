'use strict';

// Design v2: the files sent for a vacancy (a CV, a cover letter) and a private calendar feed.
// The feed's token is kept twice: its SHA-256 to find the account when the feed is fetched, and
// encrypted so the person can copy the same link again.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });

      await run(`
        ALTER TABLE users
          ADD COLUMN calendar_token_hash char(64),
          ADD COLUMN calendar_token_encrypted text`);
      await run(
        `CREATE UNIQUE INDEX users_calendar_token_hash_unique ON users (calendar_token_hash) WHERE calendar_token_hash IS NOT NULL`,
      );

      await run(`
        CREATE TABLE vacancy_files (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          vacancy_id uuid NOT NULL,
          name varchar(255) NOT NULL,
          content_type varchar(120) NOT NULL,
          size integer NOT NULL CONSTRAINT vacancy_files_size_check CHECK (size BETWEEN 1 AND 8388608),
          content bytea NOT NULL,
          sent_at timestamptz NOT NULL DEFAULT now(),
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT vacancy_files_vacancy_fk FOREIGN KEY (user_id, vacancy_id) REFERENCES vacancies (user_id, id) ON DELETE CASCADE
        )`);
      await run(`CREATE INDEX vacancy_files_vacancy_idx ON vacancy_files (user_id, vacancy_id)`);
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });
      await run(`DROP TABLE vacancy_files`);
      await run(`DROP INDEX users_calendar_token_hash_unique`);
      await run(
        `ALTER TABLE users DROP COLUMN calendar_token_hash, DROP COLUMN calendar_token_encrypted`,
      );
    });
  },
};
