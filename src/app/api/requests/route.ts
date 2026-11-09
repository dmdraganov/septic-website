import { getCurrentConsentDocument } from '@/modules/legal-documents/application/consent/get-current';
import { productCatalogController } from '@/modules/products/presentation/controllers/catalog.contoller';
import { requestController } from '@/modules/requests/presentation/controllers/request.controller';
import { requestTopicController } from '@/modules/requests/presentation/controllers/request-topic.controller';
import { requestSubmissionSchema } from '@/modules/requests/presentation/ui/model/request-schema';

export async function POST(request: Request) {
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

    const [created] = await requestController.create({
      name: input.data.name,
      phone: input.data.phone,
      locality: input.data.locality,
      topicId: topic.id,
      productId: product?.id ?? null,
      text: input.data.text || null,
      consentDocumentId: consentDocument.id,
    });
    return Response.json({ id: created.id }, { status: 201 });
  } catch (error) {
    console.error('Request creation failed', {
      name: error instanceof Error ? error.name : 'UnknownError',
    });
    return Response.json(
      { error: 'Не удалось отправить заявку. Попробуйте ещё раз.' },
      { status: 503 }
    );
  }
}
