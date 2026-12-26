import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { link, readFile, unlink, writeFile } from 'node:fs/promises';

export async function createLocalEnv() {
  if (existsSync('.env')) return;

  let contents = await readFile('.env.example', 'utf8');
  for (const key of [
    'DB_PASSWORD',
    'REDIS_PASSWORD',
    'AUTH_CODE_SECRET',
    'DEMO_PASSWORD',
  ]) {
    contents = contents.replace(
      new RegExp(`^${key}=$`, 'm'),
      `${key}=${randomBytes(32).toString('hex')}`
    );
  }

  // Publish a complete file without replacing one created by another process.
  const temporary = `.env.${randomBytes(8).toString('hex')}.tmp`;
  await writeFile(temporary, contents, { flag: 'wx', mode: 0o600 });
  try {
    await link(temporary, '.env');
    console.log('Created .env with local defaults and generated secrets.');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  } finally {
    await unlink(temporary);
  }
}

function isLoopback(hostname) {
  return hostname === '127.0.0.1' || hostname === 'localhost';
}

function readPort(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`Set ${name} to a valid local port.`);
  }
  return String(value);
}

export function configureLocalServices() {
  const { DB_USER, DB_PASSWORD, DB_NAME, DB_URL, REDIS_HOST } = process.env;
  for (const key of ['DB_USER', 'DB_PASSWORD', 'DB_NAME', 'REDIS_PASSWORD']) {
    if (!process.env[key]?.trim()) throw new Error(`Set ${key} in .env.`);
  }

  const dbPort = readPort('DB_PORT', 55432);
  const redisPort = readPort('REDIS_PORT', 56379);
  const mailpitPort = readPort('MAILPIT_HTTP_PORT', 8025);
  let database;
  try {
    database = new URL(DB_URL);
    if (
      !['postgresql:', 'postgres:'].includes(database.protocol) ||
      !isLoopback(database.hostname) ||
      (database.port || '5432') !== dbPort ||
      decodeURIComponent(database.username) !== DB_USER ||
      decodeURIComponent(database.password) !== DB_PASSWORD ||
      decodeURIComponent(database.pathname.slice(1)) !== DB_NAME ||
      database.search ||
      database.hash
    ) {
      database = undefined;
    }
  } catch {
    database = undefined;
  }
  if (!database || !isLoopback(REDIS_HOST)) {
    throw new Error(
      'DB_URL and REDIS_HOST must point to the local Compose services. DB_URL must match DB_USER, DB_PASSWORD, DB_NAME and DB_PORT. For a different stack, use npm run dev:app.'
    );
  }

  // Use the IPv4 address published by Compose even if localhost resolves to ::1 first.
  database.hostname = '127.0.0.1';
  Object.assign(process.env, {
    DB_URL: database.href,
    DB_PORT: dbPort,
    REDIS_HOST: '127.0.0.1',
    REDIS_PORT: redisPort,
    MAILPIT_SMTP_PORT: readPort('MAILPIT_SMTP_PORT', 1025),
    MAILPIT_HTTP_PORT: mailpitPort,
  });
  return `http://127.0.0.1:${mailpitPort}`;
}
