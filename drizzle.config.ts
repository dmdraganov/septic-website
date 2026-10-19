import { defineConfig } from 'drizzle-kit';
import { parseEnvConfig } from '@/shared/config/env-config';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());
const envConfig = parseEnvConfig(process.env);

export default defineConfig({
  out: './drizzle/',
  schema: './src/shared/infra/db/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: envConfig.DB_URL,
  },
});
