'use strict';

// Sign-in with a code from an authenticator app, when the person turns it on in the profile: the
// secret (encrypted), when it was turned on, and the last code's step so no code is used twice.
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query(`
      ALTER TABLE users ADD COLUMN totp_secret_encrypted text;
      ALTER TABLE users ADD COLUMN totp_enabled_at timestamptz;
      ALTER TABLE users ADD COLUMN totp_last_step integer;
    `);
  },

  down: async (queryInterface) => {
    await queryInterface.sequelize.query(`
      ALTER TABLE users DROP COLUMN totp_secret_encrypted;
      ALTER TABLE users DROP COLUMN totp_enabled_at;
      ALTER TABLE users DROP COLUMN totp_last_step;
    `);
  },
};
