import { defineConfig } from 'drizzle-kit';
import { envConfig } from '@/shared/infra/config/env-config';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(__dirname);

export default defineConfig({
  out: './drizzle/',
  schema: './src/shared/infra/db/schema/',
  dialect: 'postgresql',
  dbCredentials: {
    url: envConfig.DB_URL,
  },
});
