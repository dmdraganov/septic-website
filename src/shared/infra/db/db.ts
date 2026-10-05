import { envConfig } from '@/shared/config/env-config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { relations } from './relations';

export const db = drizzle(envConfig.DB_URL, {
  relations,
});
