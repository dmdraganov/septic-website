import { ConsentRevisionChanged } from '@/modules/legal-documents/domain/consent-revision';
import { AuthError } from '../domain/auth-error';

export function registrationConsentError(error: unknown): never {
  if (!(error instanceof ConsentRevisionChanged)) throw error;
  if (error.currentConsentVersionId === null)
    throw new AuthError('consent_unavailable');
  throw new AuthError('consent_changed', {
    currentConsentVersionId: error.currentConsentVersionId,
  });
}
