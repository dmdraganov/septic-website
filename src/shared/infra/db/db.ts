import { getEnvConfig } from '@/shared/config/env-config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { relations } from './relations';

const envConfig = getEnvConfig();

export const db = drizzle(envConfig.DB_URL, {
  relations,
});

type TransactionClient = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type DbClient = typeof db | TransactionClient;
