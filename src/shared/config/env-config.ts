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
  z.object({
    AI_API_KEY: z.string().trim().min(1),
    AI_API_URL: z.url(),
    AI_PROVIDER: z
      .string()
      .trim()
      .optional()
      .transform((value) => value || 'cloudru'),
    AI_MODEL: z
      .string()
      .trim()
      .optional()
      .transform((value) => value || 'deepseek-ai/DeepSeek-V4-Flash'),
  })
);

export const getClientIpConfig = readConfig(
  z.object({
    TRUSTED_CLIENT_IP_HEADER: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9-]*$/)
      .default(''),
  })
);

export const getAiLimitConfig = readConfig(
  z.object({
    AI_DAILY_TOKEN_LIMIT: z.coerce.number().int().positive().default(1_000_000),
    AI_MONTHLY_TOKEN_LIMIT: z.coerce
      .number()
      .int()
      .positive()
      .default(10_000_000),
  })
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

export const getSmtpConfig = readConfig(
  z
    .object({
      SMTP_HOST: z.string().trim().min(1),
      SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
      SMTP_FROM_EMAIL: z.string().trim().pipe(z.email()),
      SMTP_USER: z.string().trim().optional(),
      SMTP_PASSWORD: z.string().optional(),
      SMTP_ALLOW_INSECURE_LOOPBACK: z.string().optional(),
    })
    .refine(
      ({ SMTP_USER, SMTP_PASSWORD }) =>
        Boolean(SMTP_USER) === Boolean(SMTP_PASSWORD),
      {
        message: 'Set SMTP_USER and SMTP_PASSWORD together',
      }
    )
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
