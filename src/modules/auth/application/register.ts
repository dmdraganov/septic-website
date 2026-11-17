import { getUserByEmail } from '@/modules/users/application/get-user-by-email';
import { AuthError } from '../domain/auth-error';
import { registrationSchema } from '../domain/credentials';
import type { RegistrationDraft } from '../domain/email-challenge';
import { limitEmailDelivery } from '../infra/rate-limit';
import { hashPassword } from '../infra/password';
import { emailChallengeRepository } from '../infra/repositories/email-challenge.repo';
import { getCurrentConsentDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { issueEmailChallenge } from './send-email-code';

export async function register(input: unknown) {
  const { name, email, phone, password, consentVersionId } =
    registrationSchema.parse(input);
  await limitEmailDelivery(email);
  const currentConsent = await getCurrentConsentDocument();
  if (!currentConsent) throw new AuthError('consent_unavailable');
  if (currentConsent.id !== consentVersionId) {
    throw new AuthError('consent_changed', {
      currentConsentVersionId: currentConsent.id,
    });
  }
  if (await getUserByEmail(email)) throw new AuthError('email_taken');
  const payload: RegistrationDraft = {
    kind: 'registration',
    name,
    email,
    phone,
    passwordHash: await hashPassword(password),
    consentVersionId,
  };
  return issueEmailChallenge(email, payload);
}

export async function resendRegistrationCode(id: string) {
  const payload = await emailChallengeRepository.findRegistration(id);
  if (!registrationSchema.shape.name.safeParse(payload.name).success) {
    throw new AuthError('invalid_code');
  }
  await limitEmailDelivery(payload.email);
  return issueEmailChallenge(payload.email, payload);
}
