'use server';

import { revalidatePath } from 'next/cache';
import z from 'zod';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { isSessionStoreUnavailable } from '@/modules/auth/domain/auth-error';
import { sessionUnavailableMessage } from '@/modules/auth/presentation/session-failure';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { accountSections } from '@/shared/presentation/data/account-sections';
import {
  createRepeatRequest,
  getRepeatRequestSubmission,
} from '../../application/repeat-request';
import { updateReminderPreferences } from '../../application/update-reminder-preferences';
import { repeatSubmissionSchema } from '../../domain/repeat-request';
import { reminderPreferencesSchema } from '../../domain/service-account';

const requestSignIn = {
  ok: false,
  unauthenticated: true,
  message: 'Сессия завершилась. Войдите снова, чтобы продолжить.',
} as const;

export async function createRepeatRequestAction(input: unknown) {
  try {
    const user = await getSessionUser();
    if (!user) return requestSignIn;
    const parsed = repeatSubmissionSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: parsed.error.issues[0].message } as const;
    const result = await createRepeatRequest(user.id, parsed.data);
    if (result.ok) revalidatePath(accountSections.requests.href);
    return result;
  } catch (error) {
    logUnexpectedError('account.create_repeat_request', error);
    return {
      ok: false,
      outcomeUnknown: true,
      message: isSessionStoreUnavailable(error)
        ? sessionUnavailableMessage
        : 'Не удалось подтвердить отправку. Попробуйте отправить те же данные ещё раз.',
    } as const;
  }
}

export async function checkRepeatRequestAction(input: unknown) {
  try {
    const user = await getSessionUser();
    if (!user) return requestSignIn;
    const submissionId = z.uuid().safeParse(input);
    if (!submissionId.success)
      return { ok: false, message: 'Отправку не удалось определить.' } as const;
    return {
      ok: true,
      id: await getRepeatRequestSubmission(user.id, submissionId.data),
    } as const;
  } catch (error) {
    logUnexpectedError('account.check_repeat_request', error);
    return {
      ok: false,
      message: isSessionStoreUnavailable(error)
        ? sessionUnavailableMessage
        : 'Не удалось проверить отправку. Попробуйте ещё раз.',
    } as const;
  }
}

export async function saveReminderPreferences(input: unknown) {
  try {
    const user = await getSessionUser();
    if (!user)
      return {
        ok: false,
        unauthenticated: true,
        message: 'Сессия завершилась. Войдите снова, чтобы изменить настройки.',
      } as const;
    const parsed = reminderPreferencesSchema.safeParse(input);
    if (!parsed.success)
      return {
        ok: false,
        message: 'Проверьте настройки уведомлений.',
      } as const;
    if (parsed.data.email && !user.emailVerifiedAt)
      return { ok: false, message: 'Сначала подтвердите почту.' } as const;
    await updateReminderPreferences(user.id, parsed.data);
    revalidatePath(accountSections.reminders.href);
    return { ok: true } as const;
  } catch (error) {
    logUnexpectedError('account.save_reminder_preferences', error);
    return {
      ok: false,
      message: isSessionStoreUnavailable(error)
        ? sessionUnavailableMessage
        : 'Не удалось сохранить настройки. Попробуйте ещё раз.',
    } as const;
  }
}
