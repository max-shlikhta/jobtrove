'use strict';

// When the vacancy was saved, as the person dates it (its "created" timeline event), apart from
// when the row was written: old applications are added later with their real dates.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        ALTER TABLE vacancies ADD COLUMN saved_at timestamptz;
        UPDATE vacancies v
          SET saved_at = COALESCE(
            (SELECT min(e.occurred_at) FROM vacancy_events e
              WHERE e.user_id = v.user_id AND e.vacancy_id = v.id AND e.type = 'created'),
            v.created_at
          );
        ALTER TABLE vacancies ALTER COLUMN saved_at SET NOT NULL;
        ALTER TABLE vacancies ALTER COLUMN saved_at SET DEFAULT now();
        `,
        { transaction },
      );
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query('ALTER TABLE vacancies DROP COLUMN saved_at;', {
        transaction,
      });
    });
  },
};
