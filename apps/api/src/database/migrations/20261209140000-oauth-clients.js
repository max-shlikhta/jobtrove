'use strict';

// Apps that connect through OAuth (Claude, ChatGPT as MCP connectors) register themselves here;
// the key such an app gets is an ordinary api_tokens row that names it, so the person sees and
// revokes it beside the keys they made.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        CREATE TABLE oauth_clients (
          id varchar(64) PRIMARY KEY,
          client_secret varchar(128),
          metadata jsonb NOT NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        );
        ALTER TABLE api_tokens ADD COLUMN oauth_client_id varchar(64)
          REFERENCES oauth_clients (id) ON DELETE CASCADE;
        `,
        { transaction },
      );
    });
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        ALTER TABLE api_tokens DROP COLUMN oauth_client_id;
        DROP TABLE oauth_clients;
        `,
        { transaction },
      );
    });
  },
};
