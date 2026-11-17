import { defineConfig } from 'drizzle-kit';
import { getDatabaseConfig, loadProjectEnv } from '@/shared/config/env-config';

loadProjectEnv();
const envConfig = getDatabaseConfig();

export default defineConfig({
  out: './drizzle/',
  schema: './src/shared/infra/db/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: envConfig.DB_URL,
  },
});
