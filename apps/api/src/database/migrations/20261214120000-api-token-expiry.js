'use strict';

// Keys a person makes for an outside agent live only for one sitting (30 minutes to 8 hours);
// keys an MCP connector gets through OAuth keep no end (expires_at null). Keys made before this
// change get one more hour, so an agent at work now is not cut off mid-task.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        ALTER TABLE api_tokens ADD COLUMN expires_at timestamptz;
        UPDATE api_tokens SET expires_at = now() + interval '1 hour' WHERE oauth_client_id IS NULL;
        `,
        { transaction },
      );
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query('ALTER TABLE api_tokens DROP COLUMN expires_at;', {
        transaction,
      });
    });
  },
};
