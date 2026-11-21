import { runRedisCommand } from '@/shared/infra/redis/redis';
import { AiRequestError } from '../domain/ai-request-error';

const windowMs = 60_000;
const leaseMs = 60_000;
const activeKey = 'ai:active';
const routeLimits = {
  chat: { ip: 12, session: 8 },
  handoff: { ip: 4, session: 3 },
};

export type AiRoute = keyof typeof routeLimits;

const admitScript = `
local retry = 0
for i = 1, 3 do
  local count = tonumber(redis.call('GET', KEYS[i]) or '0')
  if count >= tonumber(ARGV[i]) then
    retry = math.max(retry, redis.call('PTTL', KEYS[i]), 1)
  end
end
if retry > 0 then return retry end

for i = 1, 3 do
  if redis.call('INCR', KEYS[i]) == 1 then
    redis.call('PEXPIRE', KEYS[i], ARGV[4])
  end
end

local time = redis.call('TIME')
local now = time[1] * 1000 + math.floor(time[2] / 1000)
for i = 4, 6 do
  redis.call('ZREMRANGEBYSCORE', KEYS[i], '-inf', now)
  if redis.call('ZCARD', KEYS[i]) >= tonumber(ARGV[i + 1]) then
    local first = redis.call('ZRANGE', KEYS[i], 0, 0, 'WITHSCORES')
    retry = math.max(retry, tonumber(first[2]) - now, 1)
  end
end
if retry > 0 then return retry end

for i = 4, 6 do
  redis.call('ZADD', KEYS[i], now + tonumber(ARGV[8]), ARGV[9])
  redis.call('PEXPIRE', KEYS[i], ARGV[8])
end
return 0
`;

const releaseScript = `
for i = 1, #KEYS do
  redis.call('ZREM', KEYS[i], ARGV[1])
end
return 1
`;

export async function admitAiRequest(
  route: AiRoute,
  ip: string,
  session: string,
  requestId: string
) {
  const limits = routeLimits[route];
  const activeKeys = [
    activeKey,
    `${activeKey}:ip:${ip}`,
    `${activeKey}:session:${session}`,
  ];
  const retry = await runRedisCommand((redis) =>
    redis.eval(admitScript, {
      keys: [
        'ai:rate:global',
        `ai:rate:${route}:ip:${ip}`,
        `ai:rate:${route}:session:${session}`,
        ...activeKeys,
      ],
      arguments: [60, limits.ip, limits.session, windowMs, 8, 2, 1, leaseMs]
        .map(String)
        .concat(requestId),
    })
  );
  if (retry === 0) {
    return () =>
      runRedisCommand((redis) =>
        redis.eval(releaseScript, {
          keys: activeKeys,
          arguments: [requestId],
        })
      );
  }
  if (typeof retry !== 'number') throw new Error('Invalid AI admission result');
  throw new AiRequestError(
    429,
    'AI_RATE_LIMITED',
    'Слишком много запросов. Попробуйте чуть позже.',
    Math.ceil(retry / 1000)
  );
}
