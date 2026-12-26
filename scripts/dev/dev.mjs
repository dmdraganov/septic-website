import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { configureLocalServices, createLocalEnv } from './local-env.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(root);
const projectName = `septic-website-dev-${createHash('sha256').update(root).digest('hex').slice(0, 12)}`;
const require = createRequire(import.meta.url);

function run(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options });
    const interrupt = () => child.kill('SIGINT');
    const terminate = () => child.kill('SIGTERM');
    process.on('SIGINT', interrupt);
    process.on('SIGTERM', terminate);
    child.once('close', (code, signal) => {
      process.off('SIGINT', interrupt);
      process.off('SIGTERM', terminate);
      if (code === 0) {
        resolve();
      } else if (signal === 'SIGINT' || signal === 'SIGTERM') {
        process.exitCode = signal === 'SIGINT' ? 130 : 143;
        reject();
      } else {
        reject(new Error(`${command} exited with ${signal ?? code}.`));
      }
    });
    child.once('error', () => reject(new Error(`Unable to start ${command}.`)));
  });
}

function runNpm(args) {
  return run(process.execPath, [process.env.npm_execpath, ...args]);
}

async function prepareDependencies() {
  const installed = 'node_modules/.package-lock.json';
  const changed =
    !existsSync(installed) ||
    statSync('package-lock.json').mtimeMs > statSync(installed).mtimeMs;
  const tools = ['next/dist/bin/next', '@next/env', 'drizzle-kit', 'tsx'];
  const ready = tools.every((tool) => {
    try {
      require.resolve(tool);
      return true;
    } catch {
      return false;
    }
  });
  if (changed || !ready) await runNpm(['ci', '--include=dev']);
}

function configureCompose() {
  let endpoint;
  try {
    endpoint = execFileSync(
      'docker',
      ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
      }
    ).trim();
  } catch {
    throw new Error(
      'Docker with Compose is required to manage local services.'
    );
  }
  if (!endpoint.startsWith('unix://') && !endpoint.startsWith('npipe://')) {
    throw new Error(
      'Select a local Docker context before managing local services.'
    );
  }

  // Pin the checked endpoint and project. Only app startup needs real credentials.
  const compose = [
    '--host',
    endpoint,
    'compose',
    '--project-name',
    projectName,
    '--env-file',
    '.env.example',
    '-f',
    'compose.yml',
    '-f',
    'compose.dev.yml',
  ];
  return (args, env = process.env) =>
    run('docker', [...compose, ...args], { env });
}

async function confirmReset() {
  if (!process.stdin.isTTY) {
    throw new Error(
      'Run npm run dev:reset -- --yes to confirm non-interactively.'
    );
  }
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return (
      (await prompt.question(
        'Delete local PostgreSQL and Redis data? Type reset to confirm: '
      )) === 'reset'
    );
  } finally {
    prompt.close();
  }
}

async function main([action, ...args]) {
  if (action === 'stop' || action === 'reset') {
    const confirmed =
      action === 'reset' && args.length === 1 && args[0] === '--yes';
    if (args.length && !confirmed)
      throw new Error(`Unexpected arguments for dev:${action}.`);
    if (action === 'reset' && !confirmed && !(await confirmReset())) return;
    const compose = configureCompose();
    const env = {
      ...process.env,
      DB_USER: 'unused',
      DB_NAME: 'unused',
      DB_PASSWORD: 'unused',
      REDIS_PASSWORD: 'unused',
    };
    await compose(action === 'reset' ? ['down', '--volumes'] : ['stop'], env);
    return;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Unset NODE_ENV=production before starting local development.'
    );
  }
  const compose = configureCompose();
  await prepareDependencies();
  await createLocalEnv();
  process.env.NODE_ENV = 'development';
  const appEnv = { ...process.env };
  const { loadEnvConfig } = require('@next/env');
  loadEnvConfig(root, true);

  const mailpitUrl = configureLocalServices();
  await compose([
    'up',
    '--detach',
    '--wait',
    '--wait-timeout',
    '90',
    'postgres',
    'redis',
    'mailpit',
  ]);
  const { prepareDatabase } = await import('./prepare-db.mjs');
  await prepareDatabase(runNpm, args.includes('--demo'));
  console.log(`Mailpit: ${mailpitUrl}`);
  await run(
    process.execPath,
    [
      require.resolve('next/dist/bin/next'),
      'dev',
      ...args.filter((arg) => arg !== '--demo'),
    ],
    {
      env: {
        ...appEnv,
        DB_URL: process.env.DB_URL,
        REDIS_HOST: process.env.REDIS_HOST,
        REDIS_PORT: process.env.REDIS_PORT,
      },
    }
  );
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  if (!process.exitCode) process.exitCode = 1;
  if (error) console.error(error.message);
}
