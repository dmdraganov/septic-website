import { getDatabaseConfig } from '@/shared/config/env-config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Client, Pool, type ClientConfig } from 'pg';
import { logUnexpectedError } from '../log-unexpected-error';
import { relations } from './relations';

// Next imports route modules at build time. Read credentials when the pool opens a connection.
class DatabaseConnection extends Client {
  constructor(options?: ClientConfig) {
    super({ ...options, connectionString: getDatabaseConfig().DB_URL });
  }
}

const pool = new Pool({
  Client: DatabaseConnection,
  connectionTimeoutMillis: 5_000,
});
pool.on('error', (error) => logUnexpectedError('postgres.idle', error));

export const db = drizzle({ client: pool, relations });

export type TransactionClient = Parameters<
  Parameters<typeof db.transaction>[0]
>[0];

export type DbClient = typeof db | TransactionClient;
