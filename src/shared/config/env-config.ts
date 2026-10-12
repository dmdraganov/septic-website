import z from 'zod';

const ENV_VARS = {
  dbUrl: 'DB_URL',
} as const;

const errors = {
  type: (variable: string, expectedType: string) =>
    `The ${variable} env variable must be a ${expectedType}`,
  empty: (variable: string) => `The ${variable} env variable cannot be empty`,
  required: (variable: string) => `The ${variable} env variable is required`,
};

const envSchema = z.object({
  [ENV_VARS.dbUrl]: z
    .string(errors.required(ENV_VARS.dbUrl))
    .trim()
    .min(1, errors.empty(ENV_VARS.dbUrl)),
});

export const envConfig = envSchema.parse(process.env);
export const parseEnvConfig = (env: NodeJS.ProcessEnv) => envSchema.parse(env);
