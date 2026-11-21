import type { EmailChallengePayload } from '../domain/email-challenge';
import type { DbClient } from '@/shared/infra/db/db';
import { sendAuthEmail } from '../infra/auth-email';
import { createEmailCode } from '../infra/email-code';
import { emailChallengeRepository } from '../infra/repositories/email-challenge.repo';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';

export async function prepareEmailChallenge(
  email: string,
  payload: EmailChallengePayload,
  source?: { transaction: DbClient; verifiedId: string }
) {
  const { id, code, codeHash } = createEmailCode(payload.kind);
  await emailChallengeRepository.issue(
    {
      id,
      email,
      purpose: payload.kind,
      payload,
      codeHash,
    },
    source
  );
  return {
    async deliver() {
      // Recovery attempts for unknown addresses share the same expiry and limits.
      if (payload.kind !== 'password_reset' || payload.userId !== null) {
        try {
          await sendAuthEmail(
            email,
            payload.kind === 'registration' && payload.existingAccount
              ? null
              : code,
            payload.kind,
            id
          );
        } catch (error) {
          try {
            await emailChallengeRepository.cancelIssue(id);
          } catch (rollbackError) {
            logUnexpectedError('auth.restore_email_challenge', rollbackError);
          }
          throw error;
        }
      }
      return { id, email };
    },
  };
}

export async function issueEmailChallenge(
  email: string,
  payload: EmailChallengePayload
) {
  const challenge = await prepareEmailChallenge(email, payload);
  return challenge.deliver();
}
