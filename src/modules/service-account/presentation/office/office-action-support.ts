import z from 'zod';
import { ConsentRevisionChanged } from '@/modules/legal-documents/domain/consent-revision';
import {
  officeActionFailure,
  officeDatabaseError,
} from '@/modules/office/presentation/office-action-failure';
import { ExistingOfficeRequest } from '../../domain/office-request';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';

export { getSessionToken as token } from '@/modules/auth/presentation/http-session';

export const positiveId = z.coerce.number().int().positive().max(2147483647);

export function failure(error: unknown): FormActionResult {
  if (error instanceof ConsentRevisionChanged)
    return { error: error.message, reload: true };
  if (error instanceof ExistingOfficeRequest)
    return {
      error: error.message,
      errorLink: {
        href: '/admin/requests/' + error.requestId,
        label: `Открыть заявку №${error.requestId} в новой вкладке`,
      },
    };
  const cause = officeDatabaseError(error);
  if (
    cause?.code === '23P01' &&
    'constraint' in cause &&
    cause.constraint === 'service_visits_calendar_no_overlap'
  ) {
    const message = 'В календаре уже есть выезд на это время.';
    return { error: message, fields: { startsAt: message }, reload: true };
  }
  return officeActionFailure(error);
}
