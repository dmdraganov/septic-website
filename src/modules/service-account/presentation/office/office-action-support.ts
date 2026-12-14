import { ConsentRevisionChanged } from '@/modules/legal-documents/domain/consent-revision';
import { officeActionFailure } from '@/modules/office/presentation/office-action-failure';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';

export { getSessionToken as token } from '@/modules/auth/presentation/http-session';

export function failure(error: unknown): FormActionResult {
  if (error instanceof ConsentRevisionChanged)
    return { error: error.message, reload: true };
  return officeActionFailure(error);
}
