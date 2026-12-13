'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import z from 'zod';
import {
  accountHome,
  accountSections,
} from '@/shared/presentation/data/account-sections';
import {
  updateProfile,
  requestAccountChange,
  resendAccountChange,
  confirmAccountChange,
} from '../../application/account';
import { AuthError } from '../../domain/auth-error';
import { sessionCookieName, setSessionCookie } from '../http-session';
import { sessionUnavailableMessage } from '../session-failure';
import { logAuthFailure } from './log-auth-failure';

async function token() {
  return (await cookies()).get(sessionCookieName)?.value;
}

function failure(operation: string, error: unknown) {
  logAuthFailure(operation, error);
  if (error instanceof AuthError) {
    const messages: Partial<Record<AuthError['code'], string>> = {
      unauthenticated: 'Сессия завершилась. Войдите в аккаунт снова.',
      invalid_code: 'Код больше недействителен. Запросите новый код.',
      code_incorrect: 'Код неверный. Проверьте цифры в последнем письме.',
      code_expired: 'Срок действия кода истёк. Запросите новый код.',
      code_attempts_exhausted: 'Попытки закончились. Запросите новый код.',
      email_taken: 'Эта почта уже используется другим аккаунтом.',
      unchanged: 'Укажите новое значение.',
      rate_limited:
        'Слишком много запросов. Повторная отправка доступна через минуту, не более 5 писем в час.',
      email_unavailable: 'Не удалось отправить письмо. Попробуйте позже.',
      session_store_unavailable: sessionUnavailableMessage,
    };
    return {
      ok: false,
      code: error.code,
      message:
        messages[error.code] ?? 'Сервис временно недоступен. Попробуйте позже.',
    } as const;
  }
  return {
    ok: false,
    code: 'unavailable',
    message:
      error instanceof z.ZodError
        ? 'Проверьте введённые данные.'
        : 'Не удалось сохранить изменения. Попробуйте ещё раз.',
  } as const;
}

export async function updateProfileAction(input: unknown) {
  try {
    await updateProfile(await token(), input);
    revalidatePath(accountHome.href, 'layout');
    return { ok: true } as const;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const fields: Record<string, string[] | undefined> =
        z.flattenError(error).fieldErrors;
      const fieldErrors = {
        name: fields.name?.[0],
        surname: fields.surname?.[0],
        patronymic: fields.patronymic?.[0],
      };
      if (fieldErrors.name || fieldErrors.surname || fieldErrors.patronymic) {
        return { ok: false, code: 'invalid_profile', fieldErrors } as const;
      }
    }
    return failure('account.update_profile', error);
  }
}

export async function requestAccountChangeAction(input: unknown) {
  try {
    return {
      ok: true,
      ...(await requestAccountChange(await token(), input)),
    } as const;
  } catch (error) {
    return failure('account.request_change', error);
  }
}

export async function resendAccountChangeAction(id: string) {
  try {
    return {
      ok: true,
      ...(await resendAccountChange(await token(), id)),
    } as const;
  } catch (error) {
    return failure('account.resend_change', error);
  }
}

export async function confirmAccountChangeAction(input: unknown) {
  try {
    const result = await confirmAccountChange(await token(), input);
    if (result.status === 'new_email') return { ok: true, ...result } as const;
    if (result.status === 'updated') await setSessionCookie(result.session);
    else (await cookies()).delete(sessionCookieName);
    revalidatePath(accountSections.profile.href);
    return { ok: true, status: result.status } as const;
  } catch (error) {
    return failure('account.confirm_change', error);
  }
}
