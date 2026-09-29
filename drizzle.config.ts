import { defineConfig } from 'drizzle-kit';
import { envConfig } from '@/shared/config/env-config';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(__dirname);

export default defineConfig({
  out: './drizzle/',
  schema: './src/shared/infra/db/schema.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: envConfig.DB_URL,
  },
});
