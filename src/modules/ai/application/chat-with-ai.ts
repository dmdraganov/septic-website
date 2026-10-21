import { isStepCount, ModelMessage, streamText } from 'ai';
import { modelProvider } from '../infra/model-provider';
import { SYSTEM_INSTRUCTION } from '../domain/system-instruction';
import { tools } from './tools';

const MAX_STEPS = 6;

export async function chatWithAi(messages: ModelMessage[]) {
  return streamText({
    model: modelProvider('deepseek-ai/DeepSeek-V4-Flash'),
    instructions: SYSTEM_INSTRUCTION,
    messages,
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    prepareStep: async ({ stepNumber }) => {
      if (stepNumber < MAX_STEPS) {
        return { toolChoice: 'none' };
      }
    },
  });
}
