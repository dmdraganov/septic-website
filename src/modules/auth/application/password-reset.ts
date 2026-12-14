import { getUserCredentialsByEmail } from '@/modules/users/application/get-user-credentials-by-email';
import { UserRepository } from '@/modules/users/infra/repositories/user.repo';
import { AuthError } from '../domain/auth-error';
import { loginSchema, passwordResetSchema } from '../domain/credentials';
import { limitEmailDelivery, limitEmailRequests } from '../infra/rate-limit';
import { hashPassword } from '../infra/password';
import { emailChallengeRepository } from '../infra/repositories/email-challenge.repo';
import { issueEmailChallenge } from './send-email-code';

export async function requestPasswordReset(input: unknown, source?: string) {
  const { email } = loginSchema.pick({ email: true }).parse(input);
  await limitEmailRequests('password-reset', source);
  const user = await getUserCredentialsByEmail(email);
  await limitEmailDelivery(email, Boolean(user));
  return issueEmailChallenge(
    email,
    user
      ? {
          kind: 'password_reset',
          userId: user.id,
          authVersion: user.authVersion,
        }
      : { kind: 'password_reset', userId: null }
  );
}

export async function resetPassword(input: unknown) {
  const { id, code, password } = passwordResetSchema.parse(input);
  await emailChallengeRepository.withVerifiedCode(
    id,
    'password_reset',
    code,
    async (tx, payload) => {
      if (
        payload.kind !== 'password_reset' ||
        payload.userId === null ||
        typeof payload.authVersion !== 'number'
      )
        throw new AuthError('invalid_code');
      const [updated] = await new UserRepository(tx).resetPassword(
        payload.userId,
        payload.authVersion,
        await hashPassword(password)
      );
      if (!updated) throw new AuthError('invalid_code');
    }
  );
}
