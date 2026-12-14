import { getAiConfig } from '@/shared/config/env-config';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

let provider: ReturnType<typeof createOpenAICompatible> | undefined;

export function modelProvider() {
  const { AI_PROVIDER, AI_MODEL, AI_API_URL, AI_API_KEY } = getAiConfig();
  provider ??= createOpenAICompatible({
    name: AI_PROVIDER,
    baseURL: AI_API_URL,
    apiKey: AI_API_KEY,
    includeUsage: true,
  });
  return provider(AI_MODEL);
}
