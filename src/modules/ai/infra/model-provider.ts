import { getEnvConfig } from '@/shared/config/env-config';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

const envConfig = getEnvConfig();

export const modelProvider = createOpenAICompatible({
  name: 'cloudru',
  baseURL: envConfig.AI_API_URL,
  apiKey: envConfig.AI_API_KEY,
});
