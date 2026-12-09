'use strict';

// The app speaks more than one language: each person's choice is kept (null until they or their
// browser pick one), and a stage keeps a name only once the person renames it. Without one it
// shows the default name of its key in the person's language (/locales, "stages").
const DEFAULT_NAMES = {
  saved: 'Збережено',
  applied: 'Відгукнувся',
  screening: 'Скринінг',
  technical: 'Технічна',
  test_task: 'Тестове',
  final: 'Фінал',
  offer: 'Офер',
  rejected: 'Відмова',
  archived: 'Архів',
};

const defaults = Object.entries(DEFAULT_NAMES);
const pairs = defaults.map((_, index) => `(:key${index}, :name${index})`).join(', ');
const replacements = Object.fromEntries(
  defaults.flatMap(([key, name], index) => [
    [`key${index}`, key],
    [`name${index}`, name],
  ]),
);

module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        ALTER TABLE users ADD COLUMN locale varchar(16);
        ALTER TABLE stages ALTER COLUMN name DROP NOT NULL;
        `,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `UPDATE stages SET name = NULL WHERE (key, name) IN (${pairs})`,
        { transaction, replacements },
      );
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        UPDATE stages SET name = defaults.name
        FROM (VALUES ${pairs}) AS defaults (key, name)
        WHERE stages.name IS NULL AND stages.key = defaults.key
        `,
        { transaction, replacements },
      );
      await queryInterface.sequelize.query(
        `
        UPDATE stages SET name = key WHERE name IS NULL;
        ALTER TABLE stages ALTER COLUMN name SET NOT NULL;
        ALTER TABLE users DROP COLUMN locale;
        `,
        { transaction },
      );
    });
  },
};
