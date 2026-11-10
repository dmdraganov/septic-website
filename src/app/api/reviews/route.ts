import { ConsentRevisionChanged } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { getRequestUser } from '@/modules/auth/presentation/session';
import { getCurrentConsentDocument } from '@/modules/legal-documents/application/consent/get-current';
import { productCatalogController } from '@/modules/products/presentation/controllers/catalog.contoller';
import { reviewInviteTokenPattern } from '@/modules/reviews/domain/review-invite';
import { reviewRepository } from '@/modules/reviews/infra/repositories/review.repo';
import { reviewFieldsSchema } from '@/modules/reviews/presentation/model/review-schema';
import { avatarMaxBytes, profileAvatarPath } from '@/shared/domain/media/image';
import { encodeImage } from '@/shared/infra/media/encode-image';
import { localMedia } from '@/shared/infra/media/local-media';
import { storeBoundImage } from '@/shared/infra/media/media-bindings';
import {
  isUploadOriginAllowed,
  readImageForm,
  requireImageFile,
  uploadErrorResponse,
} from '@/shared/presentation/media/upload-request';
import type { NextRequest } from 'next/server';
import z from 'zod';

export const runtime = 'nodejs';

const positiveId = z.coerce.number().int().positive().max(2_147_483_647);
const reviewSubmissionSchema = reviewFieldsSchema
  .extend({
    model: z
      .literal('')
      .transform(() => null)
      .or(positiveId),
    consentVersionId: positiveId,
    expectedAvatarPath: z.string().max(200).optional(),
  })
  .and(
    z.union(
      [
        z.object({
          token: z
            .string()
            .regex(
              reviewInviteTokenPattern,
              'Ссылка для отзыва недействительна.'
            ),
          requestId: z.never().optional(),
        }),
        z.object({ token: z.never().optional(), requestId: positiveId }),
      ],
      { error: 'Укажите действующее приглашение или заявку.' }
    )
  );

function avatarChanged(currentAvatarPath: string | null) {
  return Response.json(
    {
      error:
        'Фото профиля изменилось. Проверьте фото и отправьте отзыв ещё раз.',
      currentAvatarPath,
    },
    { status: 409 }
  );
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

    const {
      token,
      requestId,
      name,
      text,
      model,
      consentVersionId,
      expectedAvatarPath,
    } = parsed.data;
    const [user, consentDocument, products] = await Promise.all([
      getRequestUser(request),
      getCurrentConsentDocument(),
      model === null ? [] : productCatalogController.getAllProducts(),
    ]);
    if (requestId !== undefined && !user) {
      return Response.json(
        { error: 'Войдите в аккаунт, чтобы оставить отзыв.' },
        { status: 401 }
      );
    }
    if (model !== null && !products.some(({ id }) => id === model)) {
      return Response.json(
        { error: 'Выбранная модель недоступна.' },
        { status: 400 }
      );
    }
    if (!consentDocument) {
      return Response.json(
        { error: 'Согласие временно недоступно. Попробуйте позже.' },
        { status: 503 }
      );
    }
    if (consentVersionId !== consentDocument.id) {
      return Response.json(
        {
          error:
            'Согласие обновилось. Ознакомьтесь с новой редакцией и подтвердите его заново.',
          currentConsentVersionId: consentDocument.id,
        },
        { status: 409 }
      );
    }

    const currentAvatar = profileAvatarPath(user?.avatarPath);
    if (
      expectedAvatarPath !== undefined &&
      expectedAvatarPath !== (currentAvatar ?? '')
    )
      return avatarChanged(currentAvatar);

    const bytes = currentAvatar
      ? await localMedia.read('avatars', currentAvatar)
      : await encodeImage(requireImageFile(form, 'avatar'), 'avatar');
    if (!bytes) {
      const latestAvatar = profileAvatarPath(
        (await getRequestUser(request))?.avatarPath
      );
      if (latestAvatar !== currentAvatar) return avatarChanged(latestAvatar);
      return Response.json(
        {
          error:
            'Фото профиля недоступно. Замените его в профиле и повторите отправку.',
        },
        { status: 503 }
      );
    }

    const created = await storeBoundImage(
      'reviews',
      bytes,
      async (avatarPath) => {
        const review = {
          name,
          text,
          avatarPath,
          productId: model,
          userId: user?.id ?? null,
          consentDocumentId: consentDocument.id,
        };
        if (token !== undefined) return reviewRepository.create(token, review);
        return user && requestId !== undefined
          ? reviewRepository.createFromAccount(requestId, {
              ...review,
              userId: user.id,
            })
          : false;
      }
    );
    if (!created) {
      return Response.json(
        {
          error:
            requestId === undefined
              ? 'Приглашение недействительно, просрочено или уже использовано.'
              : 'Отзыв по этой заявке сейчас недоступен или уже отправлен.',
        },
        { status: 409 }
      );
    }

    return new Response(null, { status: 201 });
  } catch (error) {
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
