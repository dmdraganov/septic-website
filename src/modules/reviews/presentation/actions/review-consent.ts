'use server';

import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { updateReviewConsent } from '@/modules/reviews/application/review-publication';
import { revalidatePath } from 'next/cache';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';

export async function reviewConsentAction(
  source: { token: string } | { reviewId: string },
  form: FormData
): Promise<FormActionResult> {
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
