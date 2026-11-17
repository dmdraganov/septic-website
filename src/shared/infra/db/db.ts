import { getDatabaseConfig } from '@/shared/config/env-config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { relations } from './relations';

const envConfig = getDatabaseConfig();

export const db = drizzle({
  connection: {
    connectionString: envConfig.DB_URL,
    connectionTimeoutMillis: 5_000,
  },
  relations,
});

type TransactionClient = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DbClient = typeof db | TransactionClient;
