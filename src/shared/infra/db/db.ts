import { envConfig } from '@/shared/infra/config/env-config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { relations } from './relations';

export const db = drizzle(envConfig.DB_URL, {
  relations,
});
