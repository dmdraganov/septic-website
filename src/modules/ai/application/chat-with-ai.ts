import { ModelMessage, streamText } from 'ai';
import { searchKnowledgeTool } from './tools/search-knowledge';
import { modelProvider } from '../infra/model-provider';

export async function chatWithAi(messages: ModelMessage[]) {
  return streamText({
    model: modelProvider('deepseek-ai/DeepSeek-V4-Flash'),
    instructions: '',
    messages,
    tools: {
      searchKnowledgeTool,
    },
  });
}
