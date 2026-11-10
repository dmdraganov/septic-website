import type { EmailChallengePayload } from '../domain/email-challenge';
import type { DbClient } from '@/shared/infra/db/db';
import { sendAuthEmail } from '../infra/auth-email';
import { createEmailCode } from '../infra/email-code';
import { emailChallengeRepository } from '../infra/repositories/email-challenge.repo';

export async function issueEmailChallenge(
  email: string,
  payload: EmailChallengePayload,
  client?: DbClient
) {
  const { id, code, codeHash } = createEmailCode(payload.kind);
  // Recovery attempts for unknown addresses share the same expiry and limits.
  if (payload.kind !== 'password_reset' || payload.userId !== null) {
    await sendAuthEmail(email, code, payload.kind, id);
  }
  await emailChallengeRepository.issue(
    {
      id,
      email,
      purpose: payload.kind,
      payload,
      codeHash,
    },
    client
  );
  return { id, email };
}
