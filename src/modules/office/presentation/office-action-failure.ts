import z from 'zod';
import {
  AuthError,
  isSessionStoreUnavailable,
} from '@/modules/auth/domain/auth-error';
import { sessionUnavailableMessage } from '@/modules/auth/presentation/session-failure';
import { OfficeError } from '@/shared/domain/office-operation';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';

export function officeDatabaseError(error: unknown) {
  const cause = error instanceof Error ? error.cause : undefined;
  return cause && typeof cause === 'object' && 'code' in cause
    ? cause
    : undefined;
}

export function officeActionFailure(error: unknown): FormActionResult {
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
  const cause = officeDatabaseError(error);
  if (cause?.code === '23505')
    return {
      error: 'Такая запись уже существует. Проверьте название или адрес.',
    };
  if (cause?.code === '23503')
    return {
      error:
        'Связанная запись недоступна. Обновите страницу и проверьте данные.',
    };
  logUnexpectedError('office.action', error);
  return { error: 'Не удалось сохранить изменения. Повторите попытку.' };
}
