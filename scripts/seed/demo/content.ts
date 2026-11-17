import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import { reviewConsentVersion } from '@/modules/reviews/application/review-publication';
import { reviewRepository } from '@/modules/reviews/infra/repositories/review.repo';
import type { DbClient } from '@/shared/infra/db/db';
import { officeAudit } from '@/shared/infra/db/office-operation';
import {
  productDraftsTable,
  productImagesTable,
  productsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { PRODUCTS } from '../data/products';
import type { seedDemoRequests } from './requests';
import type { WriteDemoImage } from './seed-demo';

export async function seedDemoCatalog(
  tx: DbClient,
  adminId: number,
  now: Date,
  writeImage: WriteDemoImage
) {
  const { images, ...example } = PRODUCTS[0];
  const data = {
    ...example,
    slug: 'demo-tanos-3',
    name: 'ТАНОС 3 · демо',
  };
  const [product] = await tx
    .insert(productsTable)
    .values({ ...data, publishedAt: now })
    .onConflictDoNothing({ target: productsTable.slug })
    .returning({ id: productsTable.id });
  if (!product) throw new Error(`Адрес модели ${data.slug} уже используется.`);

  const gallery = [];
  for (const { path, alt } of images.slice(0, 2)) {
    gallery.push({
      path: await writeImage('products', path.slice(1)),
      alt: alt ?? null,
    });
  }
  await tx.insert(productImagesTable).values(
    gallery.map((image, sortOrder) => ({
      ...image,
      productId: product.id,
      sortOrder,
    }))
  );
  const draft = { ...data, summary: 'Демо · новая редакция карточки' };
  await tx.insert(productDraftsTable).values({
    productId: product.id,
    data: draft,
    images: [...gallery].reverse(),
  });
  await officeAudit(tx, adminId, 'productDraft', product.id, {
    from: data,
    to: draft,
  });
  return product.id;
}

export async function seedDemoDocuments(
  tx: DbClient,
  adminId: number,
  consent: string,
  privacy: string
) {
  for (const [kind, published] of [
    ['consent', consent],
    ['privacy', privacy],
  ] as const) {
    const text =
      published + '\n\n## Демо-редакция\n\nТекст для проверки редактора.';
    const draft = await new LegalDocumentRepository(tx, kind).createDraft(text);
    await officeAudit(tx, adminId, 'documentDraft', draft.id, {
      kind,
      from: null,
      to: draft.text,
    });
  }
}

type DemoReviews = Awaited<ReturnType<typeof seedDemoRequests>> & {
  adminId: number;
  consentId: number;
  now: Date;
  writeImage: WriteDemoImage;
};

export async function seedDemoReviews(tx: DbClient, demo: DemoReviews) {
  const {
    purchase,
    installation,
    maintenance,
    guestReview,
    adminId,
    consentId,
    now,
    writeImage,
  } = demo;
  for (const { request, file, text, status } of [
    {
      request: purchase,
      file: 'elena.webp',
      text: 'Демо · Помогли выбрать модель и объяснили порядок монтажа.',
      status: 'accepted',
    },
    {
      request: installation,
      file: 'marina.webp',
      text: 'Демо · Монтаж завершили вовремя. Показали, как пользоваться установкой.',
      status: 'new',
    },
    {
      request: maintenance,
      file: 'dmitry.webp',
      text: 'Демо · Отзыв отправлен повторно после обслуживания.',
      status: 'rejected',
    },
  ] as const) {
    const [review] = await tx
      .insert(reviewsTable)
      .values({
        requestId: request.id,
        userId: request.userId,
        consentDocumentId: consentId,
        name: request.name,
        avatarPath: await writeImage('reviews', 'images/reviews/' + file),
        text,
        status,
        createdAt: request.closedAt ?? now,
        publicationConsentAt: status === 'rejected' ? null : now,
        publicationConsentVersion:
          status === 'rejected' ? null : reviewConsentVersion,
        publishedAt: status === 'accepted' ? now : null,
      })
      .returning({ id: reviewsTable.id });
    if (status === 'accepted') {
      await officeAudit(tx, adminId, 'publish', review.id, {
        from: { status: 'accepted', publishedAt: null },
        to: { status, publishedAt: now },
      });
    }
  }

  const invitation = await reviewRepository.createForCompletedRequest(
    tx,
    guestReview.id
  );
  if (!invitation)
    throw new Error('Не удалось создать приглашение для отзыва.');
  return invitation.token;
}
