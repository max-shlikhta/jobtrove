'use strict';

// The whole first schema. Every table a user owns carries user_id and UNIQUE (user_id, id), so
// child rows point at their parent with a composite key and can never cross accounts.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const run = (sql) => queryInterface.sequelize.query(sql, { transaction });

      await run(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);

      await run(`
        CREATE TABLE users (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          email varchar(254) NOT NULL,
          password_hash varchar(255),
          name varchar(120),
          avatar_url varchar(1024),
          headline varchar(160),
          weekly_goal integer NOT NULL DEFAULT 10 CONSTRAINT users_weekly_goal_check CHECK (weekly_goal BETWEEN 1 AND 200),
          is_active boolean NOT NULL DEFAULT true,
          last_login_at timestamptz,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )`);
      await run(`CREATE UNIQUE INDEX users_email_unique ON users (lower(email))`);

      await run(`
        CREATE TABLE user_identities (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          provider varchar(32) NOT NULL,
          provider_user_id varchar(255) NOT NULL,
          email varchar(254) NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT user_identities_provider_unique UNIQUE (provider, provider_user_id),
          CONSTRAINT user_identities_user_provider_unique UNIQUE (user_id, provider)
        )`);

      await run(`
        CREATE TABLE sessions (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          token_hash char(64) NOT NULL CONSTRAINT sessions_token_hash_unique UNIQUE,
          expires_at timestamptz NOT NULL,
          user_agent varchar(512),
          ip varchar(64),
          last_seen_at timestamptz NOT NULL DEFAULT now(),
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )`);
      await run(`CREATE INDEX sessions_user_id_idx ON sessions (user_id)`);
      await run(`CREATE INDEX sessions_expires_at_idx ON sessions (expires_at)`);

      await run(`
        CREATE TABLE stages (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          key varchar(40) NOT NULL,
          name varchar(60) NOT NULL,
          kind varchar(16) NOT NULL CONSTRAINT stages_kind_check CHECK (kind IN ('open', 'offer', 'rejected', 'archived')),
          position integer NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT stages_user_id_id_unique UNIQUE (user_id, id),
          CONSTRAINT stages_user_key_unique UNIQUE (user_id, key)
        )`);

      await run(`
        CREATE TABLE companies (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          name varchar(160) NOT NULL,
          website varchar(1024),
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT companies_user_id_id_unique UNIQUE (user_id, id)
        )`);
      await run(
        `CREATE UNIQUE INDEX companies_user_name_unique ON companies (user_id, lower(name))`,
      );

      await run(`
        CREATE TABLE vacancies (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          company_id uuid NOT NULL,
          stage_id uuid NOT NULL,
          title varchar(200) NOT NULL,
          url varchar(2048),
          source varchar(40),
          location varchar(160),
          work_format varchar(16) CONSTRAINT vacancies_work_format_check CHECK (work_format IN ('remote', 'hybrid', 'office')),
          employment varchar(40),
          seniority varchar(40),
          salary_min integer CONSTRAINT vacancies_salary_min_check CHECK (salary_min >= 0),
          salary_max integer CONSTRAINT vacancies_salary_max_check CHECK (salary_max >= 0),
          salary_currency char(3),
          salary_period varchar(8) CONSTRAINT vacancies_salary_period_check CHECK (salary_period IN ('month', 'year', 'hour')),
          description text,
          requirements jsonb NOT NULL DEFAULT '[]',
          benefits jsonb NOT NULL DEFAULT '[]',
          stack jsonb NOT NULL DEFAULT '[]',
          next_step varchar(200),
          next_step_at timestamptz,
          applied_at timestamptz,
          stage_changed_at timestamptz NOT NULL DEFAULT now(),
          priority smallint NOT NULL DEFAULT 0 CONSTRAINT vacancies_priority_check CHECK (priority BETWEEN 0 AND 3),
          added_by varchar(16) NOT NULL DEFAULT 'user' CONSTRAINT vacancies_added_by_check CHECK (added_by IN ('user', 'inbox')),
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT vacancies_user_id_id_unique UNIQUE (user_id, id),
          CONSTRAINT vacancies_salary_range_check CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max),
          CONSTRAINT vacancies_company_fk FOREIGN KEY (user_id, company_id) REFERENCES companies (user_id, id) ON DELETE RESTRICT,
          CONSTRAINT vacancies_stage_fk FOREIGN KEY (user_id, stage_id) REFERENCES stages (user_id, id) ON DELETE RESTRICT
        )`);
      await run(
        `CREATE UNIQUE INDEX vacancies_user_url_unique ON vacancies (user_id, url) WHERE url IS NOT NULL`,
      );
      await run(`CREATE INDEX vacancies_user_stage_idx ON vacancies (user_id, stage_id)`);

      await run(`
        CREATE TABLE vacancy_events (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          vacancy_id uuid NOT NULL,
          type varchar(20) NOT NULL CONSTRAINT vacancy_events_type_check CHECK (type IN ('created', 'stage', 'applied', 'interview', 'message', 'task', 'offer', 'rejection', 'other')),
          title varchar(200) NOT NULL,
          details text,
          occurred_at timestamptz NOT NULL,
          duration_minutes integer CONSTRAINT vacancy_events_duration_check CHECK (duration_minutes BETWEEN 1 AND 1440),
          participants varchar(300),
          rating smallint CONSTRAINT vacancy_events_rating_check CHECK (rating BETWEEN 1 AND 5),
          feedback text,
          stage_id uuid,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT vacancy_events_vacancy_fk FOREIGN KEY (user_id, vacancy_id) REFERENCES vacancies (user_id, id) ON DELETE CASCADE,
          CONSTRAINT vacancy_events_stage_fk FOREIGN KEY (user_id, stage_id) REFERENCES stages (user_id, id) ON DELETE RESTRICT
        )`);
      await run(
        `CREATE INDEX vacancy_events_vacancy_idx ON vacancy_events (user_id, vacancy_id, occurred_at DESC)`,
      );
      await run(
        `CREATE INDEX vacancy_events_user_time_idx ON vacancy_events (user_id, occurred_at)`,
      );

      await run(`
        CREATE TABLE vacancy_notes (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          vacancy_id uuid NOT NULL,
          body text NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT vacancy_notes_vacancy_fk FOREIGN KEY (user_id, vacancy_id) REFERENCES vacancies (user_id, id) ON DELETE CASCADE
        )`);
      await run(`CREATE INDEX vacancy_notes_vacancy_idx ON vacancy_notes (user_id, vacancy_id)`);

      await run(`
        CREATE TABLE vacancy_contacts (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
          vacancy_id uuid NOT NULL,
          name varchar(120) NOT NULL,
          role varchar(120),
          email varchar(254),
          phone varchar(40),
          link varchar(1024),
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT vacancy_contacts_vacancy_fk FOREIGN KEY (user_id, vacancy_id) REFERENCES vacancies (user_id, id) ON DELETE CASCADE
        )`);
      await run(
        `CREATE INDEX vacancy_contacts_vacancy_idx ON vacancy_contacts (user_id, vacancy_id)`,
      );
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const table of [
        'vacancy_contacts',
        'vacancy_notes',
        'vacancy_events',
        'vacancies',
        'companies',
        'stages',
        'sessions',
        'user_identities',
        'users',
      ]) {
        await queryInterface.dropTable(table, { transaction });
      }
    });
  },
};
