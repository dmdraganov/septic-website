import { ConsentRevisionChanged } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { getRequestUser } from '@/modules/auth/presentation/http-session';
import { isSessionStoreUnavailable } from '@/modules/auth/domain/auth-error';
import { sessionUnavailableResponse } from '@/modules/auth/presentation/session-failure';
import { logUnexpectedError } from '@/shared/infra/log-unexpected-error';
import { getCurrentConsentDocument } from '@/modules/legal-documents/application/read-legal-documents';
import { productCatalogController } from '@/modules/products/presentation/controllers/catalog.controller';
import { requestController } from '@/modules/requests/presentation/controllers/request.controller';
import { requestTopicController } from '@/modules/requests/presentation/controllers/request-topic.controller';
import { requestSubmissionSchema } from '@/modules/requests/presentation/contracts/request-submission';
import {
  findPublicSubmission,
  publicSubmissionFor,
} from '@/modules/requests/application/create-request';
import { PublicSubmissionConflict } from '@/modules/requests/domain/public-submission';
import type { NextRequest } from 'next/server';

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Некорректный JSON' }, { status: 400 });
  }

  const input = requestSubmissionSchema.safeParse(body);
  if (!input.success) {
    return Response.json(
      { error: input.error.issues[0].message },
      { status: 400 }
    );
  }

  try {
    const user = await getRequestUser(request);
    const dto = {
      userId: user?.id ?? null,
      name: input.data.name,
      phone: input.data.phone,
      locality: input.data.locality,
      ...(input.data.address ? { address: input.data.address } : {}),
      topicId: input.data.topicId,
      productId: input.data.productId,
      text: input.data.text || null,
      consentDocumentId: input.data.consentVersionId,
    };
    const submission = publicSubmissionFor(input.data.submissionId, dto);
    const previous = await findPublicSubmission(submission);
    if (previous) return Response.json(previous, { status: 201 });

    const [topics, products] = await Promise.all([
      requestTopicController.getAll(),
      input.data.productId !== null
        ? productCatalogController.getAllProducts()
        : Promise.resolve([]),
    ]);
    const topic = topics.find(({ id }) => id === input.data.topicId);
    if (!topic) {
      return Response.json(
        {
          error:
            'Тема обращения недоступна. Обновите страницу и попробуйте снова.',
        },
        { status: 400 }
      );
    }
    const product = products.find(({ id }) => id === input.data.productId);
    if (input.data.productId !== null && !product) {
      return Response.json(
        {
          error:
            'Выбранная модель недоступна. Обновите страницу и выберите другую.',
        },
        { status: 400 }
      );
    }
    const consentDocument = await getCurrentConsentDocument();
    if (!consentDocument) {
      return Response.json(
        { error: 'Не удалось отправить заявку. Попробуйте позже.' },
        { status: 503 }
      );
    }

    if (input.data.consentVersionId !== consentDocument.id) {
      return Response.json(
        {
          error:
            'Согласие обновилось. Ознакомьтесь с новой редакцией и подтвердите его заново.',
          currentConsentVersionId: consentDocument.id,
        },
        { status: 409 }
      );
    }

    const [created] = await requestController.create(dto, submission);
    return Response.json({ id: created.id }, { status: 201 });
  } catch (error) {
    if (isSessionStoreUnavailable(error))
      return sessionUnavailableResponse('requests.submit', error);
    if (error instanceof PublicSubmissionConflict) {
      return Response.json({ error: error.message }, { status: 409 });
    }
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
    const requestId = logUnexpectedError('requests.submit', error);
    return Response.json(
      { error: 'Не удалось отправить заявку. Попробуйте ещё раз.' },
      { status: 503, headers: { 'X-Request-Id': requestId } }
    );
  }
}
