import { eq, inArray } from 'drizzle-orm';
import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { REQUEST_TOPICS } from '@/modules/requests/domain/request-topic';
import { reviewConsentVersion } from '@/modules/reviews/application/review-publication';
import { reviewRepository } from '@/modules/reviews/infra/repositories/review.repo';
import { addDays } from '@/modules/service-account/domain/office-date';
import { moscowDate } from '@/modules/service-account/domain/service-account';
import type { DbClient } from '@/shared/infra/db/db';
import { officeAudit } from '@/shared/infra/db/office-operation';
import {
  productDraftsTable,
  productImagesTable,
  productsTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
  usersTable,
} from '@/shared/infra/db/schema';
import { PRODUCTS } from '../data/products';
import { createDemoRequestWriter, type seedDemoRequests } from './requests';
import type { WriteSeedImage } from '../seed-images';

const demoProductSlug = 'demo-tanos-3';

export async function seedDemoCatalog(
  tx: DbClient,
  adminId: number,
  now: Date,
  writeImage: WriteSeedImage
) {
  const { images, ...example } = PRODUCTS[0];
  const data = {
    ...example,
    slug: demoProductSlug,
    name: 'ТАНОС 3 · демо',
  };
  const [product] = await tx
    .insert(productsTable)
    .values({ ...data, publishedAt: now })
    .onConflictDoNothing({ target: productsTable.slug })
    .returning({ id: productsTable.id });
  if (!product) throw new Error(`Адрес модели ${data.slug} уже используется.`);

  const gallery = [];
  for (const { file, alt } of images.slice(0, 2)) {
    gallery.push({
      path: await writeImage('products', file),
      alt,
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

type DemoReviewContext = {
  adminId: number;
  consentId: number;
  now: Date;
  writeImage: WriteSeedImage;
};

type DemoReview = {
  file: string;
  text: string;
  status: NonNullable<(typeof reviewsTable.$inferInsert)['status']>;
};

async function insertDemoReview(
  tx: DbClient,
  request: Pick<
    typeof requestsTable.$inferSelect,
    'id' | 'userId' | 'name' | 'closedAt'
  >,
  { file, text, status }: DemoReview,
  { adminId, consentId, now, writeImage }: DemoReviewContext
) {
  const [review] = await tx
    .insert(reviewsTable)
    .values({
      requestId: request.id,
      userId: request.userId,
      consentDocumentId: consentId,
      name: request.name,
      avatarPath: await writeImage('reviews', file),
      text: 'Демо · ' + text,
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

type DemoReviews = Awaited<ReturnType<typeof seedDemoRequests>> &
  DemoReviewContext;

export async function seedDemoReviews(tx: DbClient, demo: DemoReviews) {
  const { purchase, installation, maintenance, guestReview } = demo;
  for (const { request, file, text, status } of [
    {
      request: purchase,
      file: 'elena.webp',
      text: 'Помогли выбрать модель и объяснили порядок монтажа.',
      status: 'accepted',
    },
    {
      request: installation,
      file: 'marina.webp',
      text: 'Монтаж завершили вовремя. Показали, как пользоваться установкой.',
      status: 'new',
    },
    {
      request: maintenance,
      file: 'dmitry.webp',
      text: 'Отзыв отправлен повторно после обслуживания.',
      status: 'rejected',
    },
  ] as const) {
    await insertDemoReview(tx, request, { file, text, status }, demo);
  }

  const invitation = await reviewRepository.createForCompletedRequest(
    tx,
    guestReview.id,
    0
  );
  if (!invitation)
    throw new Error('Не удалось создать приглашение для отзыва.');
  return invitation.token;
}

const publishedReviewExamples = [
  {
    submissionId: '9ef53acd-2d35-427c-bf52-b7aebab6e4e1',
    name: 'Александр',
    file: 'alexander.webp',
    text: 'На консультации сравнили два варианта отвода воды и объяснили, какой подойдёт для нашего участка.',
  },
  {
    submissionId: '990a6e4c-c073-478d-ba01-4c3ad73274d5',
    name: 'Ольга',
    file: 'olga.webp',
    text: 'Помогли подобрать модель для дачи, где мы живём летом. Заранее рассказали, как подготовить её к зиме.',
  },
  {
    submissionId: '76d0af0f-f806-4a21-9733-b6fda4b03bb0',
    name: 'Андрей',
    file: 'andrey.webp',
    text: 'У нас узкий проезд к участку. Менеджер уточнил размеры и предложил место, куда сможет подъехать техника.',
  },
  {
    submissionId: '5391b501-a8a2-4d1c-abca-fd96a3839e0c',
    name: 'Марина',
    file: 'marina.webp',
    text: 'Получили смету с отдельными строками за оборудование, доставку и монтаж. Было понятно, какие работы входят в цену.',
  },
  {
    submissionId: 'a7d4a3bb-f76f-4869-bcd8-ae66ccec5ebc',
    name: 'Дмитрий',
    file: 'dmitry.webp',
    text: 'Подбирали септик для дома на троих. Уточнили расход воды и объяснили, почему нам хватит компактной модели.',
  },
];

export async function seedPublishedReviewExamples(
  tx: DbClient,
  { adminEmail, managerEmail }: { adminEmail: string; managerEmail: string },
  writeImage: WriteSeedImage
) {
  const existing = await tx
    .select({ submissionId: requestsTable.publicSubmissionId })
    .from(requestsTable)
    .where(
      inArray(
        requestsTable.publicSubmissionId,
        publishedReviewExamples.map(({ submissionId }) => submissionId)
      )
    );
  const seeded = new Set(existing.map(({ submissionId }) => submissionId));
  const missing = publishedReviewExamples.filter(
    ({ submissionId }) => !seeded.has(submissionId)
  );
  if (!missing.length) return 0;

  const staff = await tx
    .select({ id: usersTable.id, email: usersTable.email })
    .from(usersTable)
    .where(inArray(usersTable.email, [adminEmail, managerEmail]));
  const adminId = staff.find(({ email }) => email === adminEmail)?.id;
  const managerId = staff.find(({ email }) => email === managerEmail)?.id;
  const [product] = await tx
    .select({ id: productsTable.id })
    .from(productsTable)
    .where(eq(productsTable.slug, demoProductSlug));
  const [topic] = await tx
    .select({ id: requestTopicsTable.id, code: requestTopicsTable.code })
    .from(requestTopicsTable)
    .where(eq(requestTopicsTable.code, REQUEST_TOPICS.selection));
  const consent = await new ConsentDocumentRepository(tx).findCurrent();
  if (!adminId || !managerId || !product || !topic || !consent) {
    throw new Error('Не найдены данные для создания демонстрационных отзывов.');
  }

  const now = new Date();
  const today = moscowDate(now);
  const request = createDemoRequestWriter(tx, {
    managerId,
    consentId: consent.id,
    topics: new Map([[topic.code, topic.id]]),
  });
  for (const [index, example] of publishedReviewExamples.entries()) {
    if (seeded.has(example.submissionId)) continue;
    const performedOn = addDays(today, -5 - index * 3);
    const completed = await request(
      REQUEST_TOPICS.selection,
      { name: example.name, phone: '+7000000001' + index },
      'Консультация по подбору септика',
      new Date(`${addDays(performedOn, -2)}T12:00:00+03:00`),
      {
        publicSubmissionId: example.submissionId,
        status: 'completed',
        assigneeId: managerId,
        closedAt: new Date(`${performedOn}T12:00:00+03:00`),
        performedOn,
        outcome: 'Подобрана модель для участка.',
        productId: product.id,
      }
    );
    await insertDemoReview(
      tx,
      completed,
      { ...example, status: 'accepted' },
      {
        adminId,
        consentId: consent.id,
        now,
        writeImage,
      }
    );
  }
  return missing.length;
}
