import { createHash } from 'node:crypto';
import { runRedisCommand } from '@/shared/infra/redis/redis';
import { AuthError } from '../domain/auth-error';
import { emailCodeResendDelayMs } from '../domain/email-challenge';

const incrementScript = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end
return count <= tonumber(ARGV[1]) and 1 or 0
`;

async function limit(key: string, max: number, lifetimeMs: number) {
  const allowed = await runRedisCommand((redis) =>
    redis.eval(incrementScript, {
      keys: [`auth:email-limit:${key}`],
      arguments: [String(max), String(lifetimeMs)],
    })
  );
  if (allowed !== 1) throw new AuthError('rate_limited');
}

export async function limitEmailDelivery(email: string) {
  const digest = createHash('sha256').update(email).digest('hex');
  await limit(`cooldown:${digest}`, 1, emailCodeResendDelayMs);
  await limit(`hour:${digest}`, 5, 60 * 60_000);
  await limit('global-hour', 100, 60 * 60_000);
}

export async function limitLoginAttempts(email: string) {
  const digest = createHash('sha256').update(email).digest('hex');
  await limit(`login:${digest}`, 15, 15 * 60_000);
}
