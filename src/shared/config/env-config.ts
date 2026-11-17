import z from 'zod';
import { loadEnvConfig } from '@next/env';

function readConfig<Schema extends z.ZodType>(schema: Schema) {
  let config: z.output<Schema> | undefined;
  return () => (config ??= schema.parse(process.env));
}

export const getDatabaseConfig = readConfig(
  z.object({ DB_URL: z.string().trim().min(1) })
);

export const getAiConfig = readConfig(
  z.object({ AI_API_KEY: z.string().trim().min(1), AI_API_URL: z.url() })
);

export const getRedisConfig = readConfig(
  z.object({
    REDIS_HOST: z.string().trim().min(1),
    REDIS_PORT: z.coerce.number().int().min(1).max(65535),
    REDIS_PASSWORD: z.string().regex(/\S/),
  })
);

export const getSiteConfig = readConfig(
  z.object({
    NODE_ENV: z.string().optional(),
    APP_BASE_URL: z
      .url({ protocol: /^https?$/ })
      .or(z.literal(''))
      .optional(),
  })
);

export const getMediaConfig = readConfig(
  z.object({
    MEDIA_STORAGE_DIR: z
      .string()
      .optional()
      .transform((value) => value || './var/media'),
  })
);

export const getMailConfig = readConfig(
  z.object({
    RESEND_API_KEY: z.string().trim().min(1).or(z.literal('')).optional(),
    RESEND_WEBHOOK_SECRET: z
      .string()
      .regex(/^whsec_[A-Za-z0-9+/=]+$/)
      .or(z.literal(''))
      .optional(),
    RESEND_FROM_EMAIL: z.string().trim().min(1).or(z.literal('')).optional(),
  })
);

export const getAuthConfig = readConfig(
  z.object({
    AUTH_CODE_SECRET: z.string().min(32).or(z.literal('')).optional(),
  })
);

export function loadProjectEnv(preferDevelopment = false) {
  loadEnvConfig(
    process.cwd(),
    preferDevelopment && process.env.NODE_ENV !== 'production'
  );
}
