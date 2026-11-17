import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { RoleRepository } from '@/modules/users/infra/repositories/role.repo';
import {
  UserRepository,
  isUserEmailConflict,
} from '@/modules/users/infra/repositories/user.repo';
import { AuthError } from '../domain/auth-error';
import { emailCodeSchema, registrationSchema } from '../domain/credentials';
import { emailChallengeRepository } from '../infra/repositories/email-challenge.repo';
import { createSession } from './session';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';

export async function confirmRegistration(input: unknown) {
  const { id, code } = emailCodeSchema.parse(input);
  const user = await emailChallengeRepository
    .withVerifiedCode(id, 'registration', code, async (tx, draft) => {
      if (
        draft.kind !== 'registration' ||
        !registrationSchema.shape.name.safeParse(draft.name).success
      ) {
        throw new AuthError('invalid_code');
      }
      const currentConsent = await new ConsentDocumentRepository(
        tx
      ).findCurrentWithPublicationLock();
      if (!currentConsent) throw new AuthError('consent_unavailable');
      if (currentConsent.id !== draft.consentVersionId) {
        throw new AuthError('consent_changed', {
          currentConsentVersionId: currentConsent.id,
        });
      }
      const role = await new RoleRepository(tx).findByName('user');
      if (!role) throw new Error('Registration role is missing.');
      const userRepository = new UserRepository(tx);
      const [created] = await userRepository.create({
        name: draft.name,
        surname: null,
        patronymic: null,
        email: draft.email,
        phone: draft.phone,
        passwordHash: draft.passwordHash,
        roleId: role.id,
        consentDocumentId: currentConsent.id,
        emailVerifiedAt: new Date(),
      });
      if (!created) throw new Error('Failed to create user.');
      return created;
    })
    .catch((error: unknown) => {
      if (isUserEmailConflict(error)) throw new AuthError('email_taken');
      throw error;
    });

  try {
    return {
      status: 'registered',
      session: await createSession(user.id, 0),
    } as const;
  } catch (error) {
    if (
      !(error instanceof AuthError) ||
      error.code !== 'session_store_unavailable'
    )
      throw error;
    logUnexpectedError('auth.create_registration_session', error);
    return { status: 'registered_without_session' } as const;
  }
}
