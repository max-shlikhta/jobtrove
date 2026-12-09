// Creates an account from the command line, for when sign-up is closed:
// npm run user:create -- you@example.com "Your Name"
// The password is read from JOBTROVE_PASSWORD, so it stays out of the shell history.
import { sequelize } from '../src/database/index.js';
import { createAccount } from '../src/modules/auth/auth.service.js';

const [email, name] = process.argv.slice(2);
const password = process.env.JOBTROVE_PASSWORD;

if (!email || !password || password.length < 10) {
  console.error(
    'Usage: JOBTROVE_PASSWORD=… npm run user:create -- <email> [name] (10+ characters)',
  );
  process.exit(1);
}

try {
  const user = await createAccount({ email: email.toLowerCase(), password, name: name ?? null });
  console.log(`Created ${user.email}`);
} finally {
  await sequelize.close();
}
