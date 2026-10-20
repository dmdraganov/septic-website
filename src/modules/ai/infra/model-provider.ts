import { envConfig } from '@/shared/config/env-config';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

export const modelProvider = createOpenAICompatible({
  name: 'cloudru',
  baseURL: envConfig.AI_API_KEY,
  apiKey: envConfig.AI_API_KEY,
});
