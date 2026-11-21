import { isStepCount, type ModelMessage, streamText } from 'ai';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { AiRequestError } from '../domain/ai-request-error';
import { reserveAiTokens } from '../infra/ai-token-budget';
import { modelProvider } from '../infra/model-provider';
import { SYSTEM_INSTRUCTION } from '../domain/system-instruction';
import { createChatTools } from './tools';

const MAX_STEPS = 6;
const MAX_OUTPUT_TOKENS = 768;

export async function chatWithAi(
  messages: ModelMessage[],
  signal: AbortSignal,
  requestId: string
) {
  const tools = createChatTools();
  const reserve = (stepMessages: ModelMessage[]) =>
    reserveAiTokens(
      {
        instructions: SYSTEM_INSTRUCTION,
        tools: Object.values(tools).map(({ description }) => description),
        messages: stepMessages,
      },
      MAX_OUTPUT_TOKENS,
      signal,
      requestId
    );
  let settle = await reserve(messages);

  const result = streamText({
    model: modelProvider('deepseek-ai/DeepSeek-V4-Flash'),
    instructions: SYSTEM_INSTRUCTION,
    messages,
    tools,
    abortSignal: signal,
    timeout: { totalMs: 35_000, stepMs: 15_000 },
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    maxRetries: 0,
    streamRetries: 0,
    toolCallConcurrency: 1,
    onError: ({ error }) => {
      if (!signal.aborted && !(error instanceof AiRequestError)) {
        logUnexpectedError('chat.stream', error, requestId);
      }
    },
    onStepEnd: ({ usage }) => settle(usage),
    stopWhen: isStepCount(MAX_STEPS),
    prepareStep: async ({ stepNumber, messages: stepMessages }) => {
      if (stepNumber > 0) settle = await reserve(stepMessages);
      if (stepNumber === MAX_STEPS - 1) return { toolChoice: 'none' };
    },
  });
  return { result, tools };
}
