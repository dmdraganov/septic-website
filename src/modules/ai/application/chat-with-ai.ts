import { isStepCount, type ModelMessage, streamText } from 'ai';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { modelProvider } from '../infra/model-provider';
import { SYSTEM_INSTRUCTION } from '../domain/system-instruction';
import { tools } from './tools';

const MAX_STEPS = 6;

export function chatWithAi(
  messages: ModelMessage[],
  signal: AbortSignal,
  requestId: string
) {
  return streamText({
    model: modelProvider('deepseek-ai/DeepSeek-V4-Flash'),
    instructions: SYSTEM_INSTRUCTION,
    messages,
    tools,
    abortSignal: signal,
    timeout: { totalMs: 35_000, stepMs: 15_000 },
    maxRetries: 1,
    onError: ({ error }) => {
      if (!signal.aborted) logUnexpectedError('chat.stream', error, requestId);
    },
    stopWhen: isStepCount(MAX_STEPS),
    prepareStep: async ({ stepNumber }) => {
      if (stepNumber < MAX_STEPS) return;
      return { toolChoice: 'none' };
    },
  });
}
