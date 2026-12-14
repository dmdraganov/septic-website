import { getAiLimitConfig } from '@/shared/config/env-config';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { runRedisCommand } from '@/shared/infra/redis/redis';
import type { LanguageModelUsage } from 'ai';
import { AiRequestError } from '../domain/ai-request-error';

const maxInputEstimate = 32_768;
const reserveScript = `
local amount = tonumber(ARGV[1])
local retry = 0
for i = 1, 2 do
  local charged = tonumber(redis.call('HGET', KEYS[i], 'charged') or '0')
  if charged + amount > tonumber(ARGV[i + 1]) then
    retry = math.max(retry, tonumber(ARGV[i + 3]))
  end
end
if retry > 0 then return retry end
for i = 1, 2 do
  redis.call('HINCRBY', KEYS[i], 'charged', amount)
  redis.call('EXPIREAT', KEYS[i], tonumber(ARGV[i + 3]) + 120)
end
return 0
`;

const settleScript = `
for i = 1, 2 do
  if redis.call('EXISTS', KEYS[i]) == 1 then
    redis.call('HINCRBY', KEYS[i], 'charged', ARGV[1])
    redis.call('HINCRBY', KEYS[i], 'input', ARGV[2])
    redis.call('HINCRBY', KEYS[i], 'output', ARGV[3])
  end
end
return 1
`;

export async function reserveAiTokens(
  input: unknown,
  maxOutputTokens: number,
  signal: AbortSignal,
  requestId?: string
) {
  // A UTF-8 byte estimate with headroom for provider framing, without a remote tokenizer.
  const inputEstimate = Buffer.byteLength(JSON.stringify(input)) + 1024;
  if (inputEstimate > maxInputEstimate) {
    throw new AiRequestError(
      413,
      'CHAT_TOO_LARGE',
      'Диалог слишком длинный. Начните новый диалог.'
    );
  }

  signal.throwIfAborted();
  const { AI_DAILY_TOKEN_LIMIT, AI_MONTHLY_TOKEN_LIMIT } = getAiLimitConfig();
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const dayEnds = Date.UTC(year, month, now.getUTCDate() + 1) / 1000;
  const monthEnds = Date.UTC(year, month + 1, 1) / 1000;
  const date = now.toISOString();
  const keys = [
    `ai:usage:day:${date.slice(0, 10)}`,
    `ai:usage:month:${date.slice(0, 7)}`,
  ];
  const amount = inputEstimate + maxOutputTokens;
  const retryAt = await runRedisCommand((redis) =>
    redis.eval(reserveScript, {
      keys,
      arguments: [
        amount,
        AI_DAILY_TOKEN_LIMIT,
        AI_MONTHLY_TOKEN_LIMIT,
        dayEnds,
        monthEnds,
      ].map(String),
    })
  );
  if (typeof retryAt !== 'number') throw new Error('Invalid AI budget result');
  if (retryAt !== 0) {
    throw new AiRequestError(
      429,
      'AI_BUDGET_EXHAUSTED',
      'ИИ-консультант временно недоступен. Вы можете обратиться к специалисту.',
      Math.max(1, Math.ceil(retryAt - Date.now() / 1000))
    );
  }
  signal.throwIfAborted();

  let settled = false;
  return async ({ inputTokens, outputTokens }: LanguageModelUsage) => {
    if (
      settled ||
      inputTokens == null ||
      outputTokens == null ||
      !Number.isSafeInteger(inputTokens) ||
      !Number.isSafeInteger(outputTokens) ||
      inputTokens <= 0 ||
      outputTokens < 0
    )
      return;
    settled = true;
    try {
      await runRedisCommand((redis) =>
        redis.eval(settleScript, {
          keys,
          arguments: [
            inputTokens + outputTokens - amount,
            inputTokens,
            outputTokens,
          ].map(String),
        })
      );
    } catch (error) {
      logUnexpectedError('ai.budget.settle', error, requestId);
    }
  };
}
