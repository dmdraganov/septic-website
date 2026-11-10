'use server';

import z from 'zod';
import { getSessionUser } from '@/modules/auth/presentation/session';
import { redeemOfficeClaim } from '../../application/office-commands';
import { updateReviewConsent } from '@/modules/reviews/application/review-publication';
import { revalidatePath } from 'next/cache';
import type { OfficeActionResult } from './action-state';

export async function redeemRequest(
  form: FormData
): Promise<OfficeActionResult> {
  const user = await getSessionUser();
  if (!user) return { error: 'Войдите в аккаунт, чтобы привязать заявку.' };
  const requestId = z.coerce
    .number()
    .int()
    .positive()
    .max(2147483647)
    .safeParse(form.get('requestId'));
  const code = z
    .string()
    .trim()
    .regex(/^\d{8}$/)
    .safeParse(form.get('code'));
  if (!requestId.success || !code.success)
    return { error: 'Проверьте номер заявки и восьмизначный код.' };
  if (!(await redeemOfficeClaim(user.id, requestId.data, code.data))) {
    return {
      error:
        'Код недействителен. Уточните номер заявки или попросите сотрудника выдать новый код.',
    };
  }
  revalidatePath('/account', 'layout');
  return { href: '/account/requests' };
}

export async function reviewConsentAction(
  source: { token: string } | { reviewId: string },
  form: FormData
): Promise<OfficeActionResult> {
  const operation = form.get('operation');
  const version = form.get('version');
  if (
    (operation !== 'grant' && operation !== 'withdraw') ||
    typeof version !== 'string'
  ) {
    return { error: 'Обновите страницу и повторите попытку.' };
  }
  if (operation === 'grant' && form.get('permission') !== 'on')
    return { error: 'Подтвердите согласие на публикацию.' };
  const user = 'reviewId' in source ? await getSessionUser() : null;
  if ('reviewId' in source && !user)
    return { error: 'Войдите в аккаунт автора.' };
  const owner =
    'reviewId' in source
      ? { reviewId: source.reviewId, userId: user!.id }
      : source;
  if (!(await updateReviewConsent(owner, operation === 'grant', version))) {
    return { error: 'Доступ к отзыву изменился. Обновите страницу.' };
  }
  revalidatePath('/', 'layout');
  return {
    message:
      operation === 'grant'
        ? 'Согласие сохранено.'
        : 'Согласие отозвано. Отзыв скрыт.',
  };
}
