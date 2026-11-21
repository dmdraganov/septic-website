import { runRedisCommand } from './redis';

type RateLimit = {
  key: string;
  max: number;
  windowMs: number;
  checkOnly?: boolean;
};

const script = `
local retry = 0
for i, key in ipairs(KEYS) do
  local count = tonumber(redis.call('GET', key) or '0')
  if count >= tonumber(ARGV[3 * i - 2]) then
    retry = math.max(retry, redis.call('PTTL', key), 1)
  end
end
if retry > 0 then return retry end

for i, key in ipairs(KEYS) do
  if ARGV[3 * i] == '1' and redis.call('INCR', key) == 1 then
    redis.call('PEXPIRE', key, ARGV[3 * i - 1])
  end
end
return 0
`;

export async function rateLimitRetryAfter(limits: readonly RateLimit[]) {
  const retryMs = await runRedisCommand((redis) =>
    redis.eval(script, {
      keys: limits.map(({ key }) => key),
      arguments: limits.flatMap(({ max, windowMs, checkOnly }) => [
        String(max),
        String(windowMs),
        checkOnly ? '0' : '1',
      ]),
    })
  );
  if (typeof retryMs !== 'number') throw new Error('Invalid rate limit result');
  return Math.ceil(retryMs / 1000);
}
