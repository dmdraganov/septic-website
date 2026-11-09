import z from 'zod';

const ENV_VARS = {
  dbUrl: 'DB_URL',
  aiApiKey: 'AI_API_KEY',
  aiApiUrl: 'AI_API_URL',
  redisHost: 'REDIS_HOST',
  redisPort: 'REDIS_PORT',
  redisPassword: 'REDIS_PASSWORD',
} as const;

const errors = {
  type: (variable: string, expectedType: string) =>
    `The ${variable} env variable must be a ${expectedType}`,
  empty: (variable: string) => `The ${variable} env variable cannot be empty`,
  required: (variable: string) => `The ${variable} env variable is required`,
};

const envSchema = z.object({
  RESEND_API_KEY: z.string().trim().min(1).or(z.literal('')).optional(),
  RESEND_FROM_EMAIL: z.string().trim().min(1).or(z.literal('')).optional(),
  AUTH_CODE_SECRET: z.string().min(32).or(z.literal('')).optional(),
  [ENV_VARS.dbUrl]: z
    .string(errors.required(ENV_VARS.dbUrl))
    .trim()
    .min(1, errors.empty(ENV_VARS.dbUrl)),
  [ENV_VARS.aiApiKey]: z
    .string(errors.required(ENV_VARS.aiApiKey))
    .trim()
    .min(1, errors.empty(ENV_VARS.aiApiKey)),
  [ENV_VARS.aiApiUrl]: z.url().min(1),
  [ENV_VARS.redisHost]: z.string().trim().min(1),
  [ENV_VARS.redisPort]: z.coerce.number().int().min(1).max(65535),
  [ENV_VARS.redisPassword]: z
    .string(errors.required(ENV_VARS.redisPassword))
    .regex(/\S/, errors.empty(ENV_VARS.redisPassword)),
});

export const envConfig = envSchema.parse(process.env);
export const parseEnvConfig = (env: NodeJS.ProcessEnv) => envSchema.parse(env);
