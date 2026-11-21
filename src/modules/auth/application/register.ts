import { getUserByEmail } from '@/modules/users/application/get-user-by-email';
import { AuthError } from '../domain/auth-error';
import { registrationSchema } from '../domain/credentials';
import type { RegistrationDraft } from '../domain/email-challenge';
import { limitEmailDelivery, limitEmailRequests } from '../infra/rate-limit';
import { hashPassword } from '../infra/password';
import { emailChallengeRepository } from '../infra/repositories/email-challenge.repo';
import { checkCurrentConsentRevision } from '@/modules/legal-documents/application/read-legal-documents';
import { registrationConsentError } from './registration-consent';
import { issueEmailChallenge } from './send-email-code';

export async function register(input: unknown, source?: string) {
  const { name, email, phone, password, consentVersionId } =
    registrationSchema.parse(input);
  await limitEmailRequests('registration', source);
  await limitEmailDelivery(email);
  await checkCurrentConsentRevision(consentVersionId).catch(
    registrationConsentError
  );
  const user = await getUserByEmail(email);
  const passwordHash = await hashPassword(password);
  const payload: RegistrationDraft = user
    ? { kind: 'registration', email, existingAccount: true }
    : {
        kind: 'registration',
        name,
        email,
        phone,
        passwordHash,
        consentVersionId,
      };
  return issueEmailChallenge(email, payload);
}

export async function resendRegistrationCode(id: string, source?: string) {
  await limitEmailRequests('registration', source);
  const payload = await emailChallengeRepository.findRegistration(id);
  if (
    !payload.existingAccount &&
    !registrationSchema.shape.name.safeParse(payload.name).success
  ) {
    throw new AuthError('invalid_code');
  }
  await limitEmailDelivery(payload.email);
  const user = await getUserByEmail(payload.email);
  return issueEmailChallenge(
    payload.email,
    user
      ? { kind: 'registration', email: payload.email, existingAccount: true }
      : payload
  );
}
