'use server';

import {
  issueReviewInvite as issueInvite,
  manageReview,
  revokeReviewInvite as revokeInvite,
} from '@/modules/reviews/application/review-publication';
import { invalidatePublicReviews } from '@/modules/reviews/presentation/public-reviews-cache';
import { OfficeError } from '@/shared/domain/office-operation';
import type { FormActionResult } from '@/shared/presentation/components/forms/form-action';
import { failure, token } from '../office-action-support';
import {
  issueReviewInviteFormSchema,
  manageReviewFormSchema,
  reviewConditionsFormSchema,
  revokeReviewInviteFormSchema,
} from '../office-form-schemas';

export async function issueReviewInvite(
  data: FormData
): Promise<FormActionResult> {
  try {
    const invite = issueReviewInviteFormSchema.parse(Object.fromEntries(data));
    const result = await issueInvite(await token(), invite);
    if (result.replayed)
      return {
        error:
          'Приглашение уже выдано. Если ссылка потеряна, загрузите форму и перевыпустите её.',
        reload: true,
      };
    if (!result.path)
      throw new OfficeError(
        'Приглашение доступно для завершённой заявки без отзыва.'
      );
    return {
      message: 'Приглашение готово. Передайте ссылку клиенту.',
      copy: result.path,
    };
  } catch (error) {
    return failure(error);
  }
}

export async function revokeReviewInvite(
  data: FormData
): Promise<FormActionResult> {
  try {
    const { inviteId } = revokeReviewInviteFormSchema.parse(
      Object.fromEntries(data)
    );
    await revokeInvite(await token(), inviteId);
    return { message: 'Приглашение отозвано.' };
  } catch (error) {
    return failure(error);
  }
}

export async function saveReviewConditions(
  data: FormData
): Promise<FormActionResult> {
  try {
    const { reviewId, conditions, confirmationReference, expectedState } =
      reviewConditionsFormSchema.parse(Object.fromEntries(data));
    await manageReview(
      await token(),
      reviewId,
      { conditions, confirmationReference },
      expectedState
    );
    return { message: 'Условия публикации сохранены.' };
  } catch (error) {
    return failure(error);
  }
}

export async function updateReview(data: FormData): Promise<FormActionResult> {
  try {
    const { reviewId, action, expectedState } = manageReviewFormSchema.parse(
      Object.fromEntries(data)
    );
    await manageReview(await token(), reviewId, action, expectedState);
    invalidatePublicReviews();
    return {
      message: {
        accept: 'Отзыв одобрен.',
        reject: 'Отзыв отклонён и скрыт с сайта.',
        publish: 'Отзыв опубликован на сайте.',
        unpublish: 'Отзыв снят с публикации.',
        revokeConsent: 'Отзыв согласия зафиксирован. Публикация прекращена.',
      }[action],
    };
  } catch (error) {
    return failure(error);
  }
}
