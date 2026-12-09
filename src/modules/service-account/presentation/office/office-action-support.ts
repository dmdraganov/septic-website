import { cookies } from 'next/headers';
import z from 'zod';
import { sessionCookieName } from '@/modules/auth/presentation/http-session';
import { requireRole } from '@/modules/auth/application/require-role';
import { ConsentRevisionChanged } from '@/modules/legal-documents/domain/consent-revision';
import {
  AuthError,
  isSessionStoreUnavailable,
} from '@/modules/auth/domain/auth-error';
import { sessionUnavailableMessage } from '@/modules/auth/presentation/session-failure';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { OfficeError } from '@/shared/domain/office-operation';
import { ExistingOfficeRequest } from '../../domain/office-request';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';

export const token = async () =>
  (await cookies()).get(sessionCookieName)?.value;

export async function requireOfficeAdmin() {
  return requireRole(await token(), ['admin']);
}

export const positiveId = z.coerce.number().int().positive().max(2147483647);

export const version = z.coerce.number().int().min(0).max(2147483647);

export function failure(error: unknown): FormActionResult {
  if (error instanceof z.ZodError)
    return {
      error: 'Проверьте данные формы.',
      fields: Object.fromEntries(
        error.issues.map(({ path, message }) => [
          String(path[0]),
          message.startsWith('Invalid') || message.startsWith('Too ')
            ? 'Проверьте значение поля.'
            : message,
        ])
      ),
    };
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
  if (error instanceof OfficeError)
    return {
      error: error.message,
      reload: error.reload,
      fields: error.field ? { [error.field]: error.message } : undefined,
    };
  if (isSessionStoreUnavailable(error)) {
    logUnexpectedError('office.action', error);
    return { error: sessionUnavailableMessage };
  }
  if (error instanceof AuthError && error.code === 'unauthenticated')
    return { error: 'Сессия завершилась. Войдите в аккаунт снова.' };
  if (error instanceof AuthError && error.code === 'forbidden')
    return { error: 'У вашей роли нет прав для этого действия.' };
  const cause = error instanceof Error ? error.cause : undefined;
  if (cause && typeof cause === 'object' && 'code' in cause) {
    if (
      cause.code === '23P01' &&
      'constraint' in cause &&
      cause.constraint === 'service_visits_calendar_no_overlap'
    ) {
      const message = 'В календаре уже есть выезд на это время.';
      return { error: message, fields: { startsAt: message }, reload: true };
    }
    if (
      cause.code === '23505' &&
      'constraint' in cause &&
      cause.constraint === 'products_slug_key'
    ) {
      const message = 'Этот адрес уже занят. Введите другой адрес модели.';
      return { error: message, fields: { slug: message } };
    }
    if (cause.code === '23505')
      return {
        error: 'Такая запись уже существует. Проверьте название или адрес.',
      };
    if (cause.code === '23503')
      return {
        error:
          'Связанная запись недоступна. Обновите страницу и проверьте данные.',
      };
  }
  logUnexpectedError('office.action', error);
  return { error: 'Не удалось сохранить изменения. Повторите попытку.' };
}
