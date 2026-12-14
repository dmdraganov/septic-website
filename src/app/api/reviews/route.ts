import {
  ConsentRevisionChanged,
  ReviewPublicationRevisionChanged,
} from '@/modules/legal-documents/domain/consent-revision';
import { consentRevisionResponse } from '@/modules/legal-documents/presentation/consent-revision-response';
import { getRequestUser } from '@/modules/auth/presentation/http-session';
import { isSessionStoreUnavailable } from '@/modules/auth/domain/auth-error';
import { sessionUnavailableResponse } from '@/modules/auth/presentation/session-failure';
import {
  submitReview,
  type ReviewSubmissionResult,
} from '@/modules/reviews/application/submit-review';
import { reviewSubmissionSchema } from '@/modules/reviews/presentation/contracts/review-submission';
import { avatarMaxBytes } from '@/shared/domain/media/image';
import {
  isUploadOriginAllowed,
  readImageForm,
  requireImageFile,
  uploadErrorResponse,
} from '@/shared/presentation/media/upload-request';
import type { NextRequest } from 'next/server';

export const runtime = 'nodejs';

function reviewResponse(result: ReviewSubmissionResult) {
  switch (result.kind) {
    case 'created':
      return new Response(null, { status: 201 });
    case 'session-required':
      return Response.json(
        { error: 'Войдите в аккаунт, чтобы оставить отзыв.' },
        { status: 401 }
      );
    case 'avatar-changed':
      return Response.json(
        {
          error:
            'Фото профиля изменилось. Проверьте фото и отправьте отзыв ещё раз.',
          currentAvatarPath: result.currentAvatarPath,
        },
        { status: 409 }
      );
    case 'avatar-unavailable':
      return Response.json(
        {
          error:
            'Фото профиля недоступно. Замените его в профиле и повторите отправку.',
        },
        { status: 503 }
      );
    case 'publication-changed':
      return Response.json(
        {
          error:
            'Условия публикации изменились. Обновите страницу и подтвердите согласие ещё раз.',
        },
        { status: 409 }
      );
    case 'invitation-unavailable':
      return Response.json(
        {
          error:
            'Приглашение недействительно, просрочено или уже использовано.',
        },
        { status: 409 }
      );
    case 'request-unavailable':
      return Response.json(
        { error: 'Отзыв по этой заявке сейчас недоступен или уже отправлен.' },
        { status: 409 }
      );
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!isUploadOriginAllowed(request))
      return Response.json(
        { error: 'Отправка с этого сайта недоступна.' },
        { status: 403 }
      );

    const form = await readImageForm(request, avatarMaxBytes);
    if (
      [
        'publicationRevision',
        'publicationShowName',
        'publicationShowPhoto',
        'publicationRestrictReuse',
        'publicationConditions',
      ].some((field) => form.has(field))
    )
      return reviewResponse({ kind: 'publication-changed' });

    const parsed = reviewSubmissionSchema.safeParse({
      ...Object.fromEntries(form),
      consent: form.get('consent') === 'true',
      publicationConsent: form.get('publicationConsent') === 'true',
      publication: {
        fullName: form.get('publicationFullName'),
        email: form.get('publicationEmail'),
      },
    });
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    return reviewResponse(
      await submitReview(
        parsed.data,
        () => getRequestUser(request),
        () => requireImageFile(form, 'avatar')
      )
    );
  } catch (error) {
    if (isSessionStoreUnavailable(error))
      return sessionUnavailableResponse('reviews.submit', error);
    if (error instanceof ReviewPublicationRevisionChanged) {
      const currentPublicationConsentDocumentId = error.currentVersionId;
      return Response.json(
        {
          error:
            currentPublicationConsentDocumentId === null
              ? 'Согласие на публикацию отзыва временно недоступно.'
              : 'Согласие на публикацию отзыва обновилось. Прочитайте новую редакцию и подтвердите её.',
          currentPublicationConsentDocumentId,
        },
        { status: currentPublicationConsentDocumentId === null ? 503 : 409 }
      );
    }
    if (error instanceof ConsentRevisionChanged)
      return consentRevisionResponse(
        error,
        'Согласие временно недоступно. Попробуйте позже.'
      );
    return uploadErrorResponse(
      error,
      'Не удалось отправить отзыв. Попробуйте ещё раз.'
    );
  }
}
