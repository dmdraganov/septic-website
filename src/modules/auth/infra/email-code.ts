import { createHmac, hash, randomInt, randomUUID } from 'node:crypto';
import { getAuthConfig } from '@/shared/config/env-config';
import { AuthError } from '../domain/auth-error';
import type { EmailChallengePurpose } from '../domain/email-challenge';

export function hashEmailCode(
  id: string,
  purpose: EmailChallengePurpose,
  code: string
) {
  const secret = getAuthConfig().AUTH_CODE_SECRET;
  if (!secret) throw new AuthError('email_unavailable');
  return createHmac('sha256', secret)
    .update(`${id}:${purpose}:${code}`)
    .digest('hex');
}

export function createEmailCode(purpose: EmailChallengePurpose) {
  const id = randomUUID();
  const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
  return { id, code, codeHash: hashEmailCode(id, purpose, code) };
}
