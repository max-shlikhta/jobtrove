'use strict';

// The preparation checklist of a vacancy: [{ text, done }], in the order the person keeps it.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query(
      "ALTER TABLE vacancies ADD COLUMN prep jsonb NOT NULL DEFAULT '[]'::jsonb;",
    );
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.query('ALTER TABLE vacancies DROP COLUMN prep;');
  },
};
