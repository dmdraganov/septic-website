'use server';

import { revalidatePath } from 'next/cache';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { isSessionStoreUnavailable } from '@/modules/auth/domain/auth-error';
import { sessionUnavailableMessage } from '@/modules/auth/presentation/session-failure';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { db } from '@/shared/infra/db/db';
import { eq } from 'drizzle-orm';
import { reenableReminderChannels } from '../../infra/reminder-queue';
import { reminderPreferencesTable, usersTable } from '@/shared/infra/db/schema';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { createRepeatRequest } from '../../application/repeat-request';
import { repeatSubmissionSchema } from '../../domain/repeat-request';
import { reminderPreferencesSchema } from '../../domain/service-account';

export async function createRepeatRequestAction(input: unknown) {
  try {
    const user = await getSessionUser();
    if (!user)
      return {
        ok: false,
        unauthenticated: true,
        message: 'Сессия завершилась. Войдите снова, чтобы отправить заявку.',
      } as const;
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
      message: isSessionStoreUnavailable(error)
        ? sessionUnavailableMessage
        : 'Не удалось отправить заявку. Попробуйте ещё раз.',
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
    await db.transaction(async (tx) => {
      await tx
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.id, user.id))
        .for('no key update');
      await tx
        .insert(reminderPreferencesTable)
        .values({ userId: user.id, ...parsed.data })
        .onConflictDoUpdate({
          target: reminderPreferencesTable.userId,
          set: parsed.data,
        });
      await reenableReminderChannels(
        tx,
        user.id,
        (['account', 'email'] as const).filter(
          (channel) => parsed.data[channel]
        )
      );
    });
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
