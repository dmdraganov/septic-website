'use server';

import { cookies, headers } from 'next/headers';
import { getClientIpBucket } from '@/shared/presentation/http/client-ip';
import { login } from '../../application/login';
import { logout } from '../../application/logout';
import { register, resendRegistrationCode } from '../../application/register';
import { confirmRegistration } from '../../application/confirm-registration';
import {
  requestPasswordReset,
  resetPassword,
} from '../../application/password-reset';
import z from 'zod';
import { AuthError, isSessionStoreUnavailable } from '../../domain/auth-error';
import { sessionCookieName, setSessionCookie } from '../http-session';
import { sessionUnavailableMessage } from '../session-failure';
import { logAuthFailure } from './log-auth-failure';

export async function logoutAction(): Promise<string | null> {
  const cookieStore = await cookies();

  try {
    await logout(cookieStore.get(sessionCookieName)?.value);
  } catch (error) {
    logAuthFailure('auth.logout', error);
    return isSessionStoreUnavailable(error)
      ? sessionUnavailableMessage
      : 'Не удалось выйти из аккаунта. Попробуйте ещё раз.';
  }

  cookieStore.delete(sessionCookieName);
  return null;
}

export async function loginAction(input: unknown) {
  try {
    const { session } = await login(input, getClientIpBucket(await headers()));
    await setSessionCookie(session);
    return { ok: true } as const;
  } catch (error) {
    if (error instanceof AuthError && error.code === 'rate_limited') {
      return {
        ok: false,
        message: 'Слишком много попыток входа. Попробуйте чуть позже.',
      } as const;
    }
    if (error instanceof AuthError && error.code === 'invalid_credentials') {
      return {
        ok: false,
        message: 'Неверная электронная почта или пароль.',
      } as const;
    }
    logAuthFailure('auth.login', error);
    return {
      ok: false,
      message: isSessionStoreUnavailable(error)
        ? sessionUnavailableMessage
        : 'Не удалось войти. Попробуйте позже.',
    } as const;
  }
}

function emailFailure(operation: string, error: unknown) {
  logAuthFailure(operation, error);
  if (error instanceof AuthError) {
    const messages: Partial<Record<AuthError['code'], string>> = {
      email_taken:
        'Аккаунт с такой почтой уже существует. Войдите или восстановите пароль.',
      consent_changed:
        'Согласие обновилось. Ознакомьтесь с новой версией и подтвердите её.',
      consent_unavailable: 'Согласие временно недоступно. Попробуйте позже.',
      invalid_code: 'Код больше недействителен. Запросите новый код.',
      code_incorrect: 'Код неверный. Проверьте цифры в последнем письме.',
      code_expired: 'Срок действия кода истёк. Запросите новый код.',
      code_attempts_exhausted: 'Попытки закончились. Запросите новый код.',
      rate_limited: 'Слишком много запросов. Попробуйте ещё раз позже.',
      email_unavailable: 'Не удалось отправить письмо. Попробуйте позже.',
      session_store_unavailable: sessionUnavailableMessage,
    };
    return {
      ok: false,
      code: error.code,
      message:
        messages[error.code] ?? 'Сервис временно недоступен. Попробуйте позже.',
      currentConsentVersionId: error.currentConsentVersionId,
    } as const;
  }
  return {
    ok: false,
    code: 'unavailable',
    message: 'Не удалось выполнить действие. Попробуйте позже.',
  } as const;
}

export async function registerAction(input: unknown) {
  try {
    return {
      ok: true,
      ...(await register(input, getClientIpBucket(await headers()))),
    } as const;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const message = error.issues.find(
        ({ path }) => path[0] === 'name'
      )?.message;
      if (message) {
        return {
          ok: false,
          code: 'invalid_name',
          fieldErrors: { name: message },
        } as const;
      }
    }
    return emailFailure('auth.register', error);
  }
}

export async function resendRegistrationAction(id: string) {
  try {
    return {
      ok: true,
      ...(await resendRegistrationCode(
        z.uuid().parse(id),
        getClientIpBucket(await headers())
      )),
    } as const;
  } catch (error) {
    return emailFailure('auth.resend_registration', error);
  }
}

export async function confirmRegistrationAction(input: unknown) {
  try {
    const result = await confirmRegistration(input);
    if (result.status === 'registered') await setSessionCookie(result.session);
    return {
      ok: true,
      withoutSession: result.status === 'registered_without_session',
    } as const;
  } catch (error) {
    return emailFailure('auth.confirm_registration', error);
  }
}

export async function requestPasswordResetAction(input: unknown) {
  try {
    return {
      ok: true,
      ...(await requestPasswordReset(
        input,
        getClientIpBucket(await headers())
      )),
    } as const;
  } catch (error) {
    return emailFailure('auth.request_password_reset', error);
  }
}

export async function resetPasswordAction(input: unknown) {
  try {
    await resetPassword(input);
    (await cookies()).delete(sessionCookieName);
    return { ok: true } as const;
  } catch (error) {
    return emailFailure('auth.reset_password', error);
  }
}
