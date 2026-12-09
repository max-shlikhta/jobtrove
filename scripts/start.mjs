// Runs Jobtrove with one command: migrations, then the API (on this computer only) and the web
// app, which serves the pages and proxies /api/v1 to the API, so one address is all you open.
// `--dev` runs both with auto-reload instead of the production builds.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const apiDir = fileURLToPath(new URL('../apps/api/', import.meta.url));
const webDir = fileURLToPath(new URL('../apps/web/', import.meta.url));
const require = createRequire(import.meta.url);

const envFile = `${apiDir}.env`;
const fileEnv = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {};
const missing = [];
const setting = (name) => {
  const value = process.env[name] ?? fileEnv[name];

  if (!value) {
    missing.push(name);
  }

  return value ?? '';
};

const apiHost = setting('HOST');
const apiPort = setting('PORT');
const webHost = setting('WEB_HOST');
const webPort = setting('WEB_PORT');

if (missing.length > 0) {
  console.error(`[start] Set ${missing.join(', ')} in apps/api/.env (see apps/api/.env.example)`);
  process.exit(1);
}

const reachable = (host) => (host === '0.0.0.0' || host === '::' ? '127.0.0.1' : host);
const apiUrl = `http://${reachable(apiHost)}:${apiPort}`;
const dev = process.argv.includes('--dev');
const env = {
  ...process.env,
  NODE_OPTIONS: [process.env.NODE_OPTIONS, '--use-system-ca'].filter(Boolean).join(' '),
  API_URL: apiUrl,
  ...(!dev && { NODE_ENV: 'production' }),
};
const children = new Set();
let stopping = false;

const log = (message) => {
  console.log(`[start] ${message}`);
};

const pipeOutput = (child, label) => {
  createInterface({ input: child.stdout }).on('line', (line) => {
    console.log(`[${label}] ${line}`);
  });
  createInterface({ input: child.stderr }).on('line', (line) => {
    console.error(`[${label}] ${line}`);
  });
};

const stopAll = (code) => {
  if (stopping) {
    return;
  }

  stopping = true;
  children.forEach((child) => {
    child.kill();
  });
  process.exitCode = code;
};

const run = (label, args, cwd) => {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.add(child);
  pipeOutput(child, label);
  return child;
};

const runToEnd = (label, args, cwd) =>
  new Promise((resolve, reject) => {
    run(label, args, cwd).on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${label} exited with code ${code}`));
      }
    });
  });

const keepRunning = (label, args, cwd) => {
  const child = run(label, args, cwd);

  child.on('exit', (code) => {
    children.delete(child);

    if (!stopping) {
      log(`${label} stopped (code ${code}), shutting down`);
      stopAll(code || 1);
    }
  });

  return child;
};

const waitForApi = async () => {
  const deadline = Date.now() + 60_000;

  const attempt = async () => {
    const ready = await fetch(`${apiUrl}/health`).then(
      (response) => response.ok,
      () => false,
    );

    if (ready) {
      return;
    }

    if (Date.now() > deadline || stopping) {
      throw new Error(`API did not become ready at ${apiUrl}/health`);
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
    await attempt();
  };

  await attempt();
};

const main = async () => {
  if (!dev && (!existsSync(`${apiDir}dist/server.js`) || !existsSync(`${webDir}.next/BUILD_ID`))) {
    throw new Error('Build first: npm run build');
  }

  log('Applying database migrations');
  await runToEnd('migrate', [require.resolve('sequelize-cli/lib/sequelize'), 'db:migrate'], apiDir);

  keepRunning(
    'api',
    dev
      ? [require.resolve('tsx/cli'), 'watch', 'src/server.ts']
      : ['--enable-source-maps', 'dist/server.js'],
    apiDir,
  );
  await waitForApi();

  const next = require.resolve('next/dist/bin/next');
  keepRunning(
    'web',
    [next, dev ? 'dev' : 'start', '--hostname', webHost, '--port', webPort],
    webDir,
  );
  log(`Jobtrove: http://localhost:${webPort}`);
};

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    stopAll(0);
  });
}

main().catch((error) => {
  console.error(`[start] ${error.message}`);
  stopAll(1);
});
