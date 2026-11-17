import { ConsentRevisionChanged } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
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
    case 'consent-unavailable':
      return Response.json(
        { error: 'Согласие временно недоступно. Попробуйте позже.' },
        { status: 503 }
      );
    case 'consent-changed':
      return Response.json(
        {
          error:
            'Согласие обновилось. Ознакомьтесь с новой редакцией и подтвердите его заново.',
          currentConsentVersionId: result.currentConsentVersionId,
        },
        { status: 409 }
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
    const parsed = reviewSubmissionSchema.safeParse({
      ...Object.fromEntries(form),
      consent: form.get('consent') === 'true',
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
    if (error instanceof ConsentRevisionChanged) {
      return Response.json(
        {
          error: error.message,
          currentConsentVersionId: error.currentConsentVersionId,
        },
        {
          status: error.currentConsentVersionId ? 409 : 503,
        }
      );
    }
    return uploadErrorResponse(
      error,
      'Не удалось отправить отзыв. Попробуйте ещё раз.'
    );
  }
}
