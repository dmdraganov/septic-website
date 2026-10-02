import { envConfig } from '@/shared/infra/config/env-config';
import { drizzle } from 'drizzle-orm/node-postgres'; 

export const db = drizzle(envConfig.DB_URL);