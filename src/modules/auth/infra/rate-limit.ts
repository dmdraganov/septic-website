import { createHash } from 'node:crypto';
import { rateLimitRetryAfter } from '@/shared/infra/redis/rate-limit';
import { AuthError } from '../domain/auth-error';
import { emailCodeResendDelayMs } from '../domain/email-challenge';

const minute = 60_000;
const hour = 60 * minute;

function emailKey(email: string) {
  return createHash('sha256').update(email).digest('hex');
}

async function enforce(limits: Parameters<typeof rateLimitRetryAfter>[0]) {
  if (await rateLimitRetryAfter(limits)) throw new AuthError('rate_limited');
}

export function limitEmailRequests(
  purpose: 'registration' | 'password-reset',
  source?: string
) {
  const key = `auth:email-requests:${purpose}`;
  const limits = [{ key: `${key}:global`, max: 60, windowMs: minute }];
  if (source)
    limits.push({ key: `${key}:ip:${source}`, max: 10, windowMs: minute });
  return enforce(limits);
}

export function limitEmailDelivery(email: string, willSend = true) {
  const digest = emailKey(email);
  return enforce([
    {
      key: `auth:email-limit:cooldown:${digest}`,
      max: 1,
      windowMs: emailCodeResendDelayMs,
    },
    { key: `auth:email-limit:hour:${digest}`, max: 5, windowMs: hour },
    {
      key: 'auth:email-limit:global-hour',
      max: 100,
      windowMs: hour,
      checkOnly: !willSend,
    },
  ]);
}

export function limitLoginAttempts(email: string, source?: string) {
  const limits = [
    { key: 'auth:login:global', max: 120, windowMs: minute },
    {
      key: `auth:login:${source ?? 'unknown'}:email:${emailKey(email)}`,
      max: 15,
      windowMs: 15 * minute,
    },
  ];
  if (source)
    limits.push({ key: `auth:login:ip:${source}`, max: 30, windowMs: minute });
  return enforce(limits);
}
