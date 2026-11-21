import { getAiConfig } from '@/shared/config/env-config';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';

let provider: ReturnType<typeof createOpenAICompatible> | undefined;

export function modelProvider(modelId: string) {
  if (!provider) {
    const { AI_API_URL, AI_API_KEY } = getAiConfig();
    provider = createOpenAICompatible({
      name: 'cloudru',
      baseURL: AI_API_URL,
      apiKey: AI_API_KEY,
      includeUsage: true,
    });
  }
  return provider(modelId);
}
