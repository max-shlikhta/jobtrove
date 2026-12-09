'use strict';

// A card's place in its board column, as the person put it (0 on top); empty until they do, and
// again after a move to another stage, so a card that just arrived sits on top.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query('ALTER TABLE vacancies ADD COLUMN board_rank integer;');
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.query('ALTER TABLE vacancies DROP COLUMN board_rank;');
  },
};
