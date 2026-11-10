import { defineConfig } from 'drizzle-kit';
import { getEnvConfig, loadProjectEnv } from '@/shared/config/env-config';

loadProjectEnv();
const envConfig = getEnvConfig();

export default defineConfig({
  out: './drizzle/',
  schema: './src/shared/infra/db/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: envConfig.DB_URL,
  },
});
