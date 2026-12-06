import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { reviewConsentVersion } from '@/modules/reviews/domain/review-consent';
import { addDays } from '@/modules/service-account/domain/office-date';
import { moscowDate } from '@/modules/service-account/domain/service-account';
import type { DbClient } from '@/shared/infra/db/db';
import {
  productsTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
import { REVIEWS } from '../data/reviews';
import type { WriteSeedImage } from '../seed-images';
import { createSeedRequestWriter } from '../seed-request';

export async function seedReviews(tx: DbClient, writeImage: WriteSeedImage) {
  const production = process.env.NODE_ENV === 'production';

  const existing = await tx
    .select({
      submissionId: requestsTable.publicSubmissionId,
      reviewId: reviewsTable.id,
      reviewText: reviewsTable.text,
      isExample: reviewsTable.isExample,
    })
    .from(requestsTable)
    .leftJoin(reviewsTable, eq(reviewsTable.requestId, requestsTable.id))
    .where(
      inArray(
        requestsTable.publicSubmissionId,
        REVIEWS.map(({ submissionId }) => submissionId)
      )
    );
  const seeded = new Map(existing.map((row) => [row.submissionId, row]));
  for (const example of REVIEWS) {
    const previous = seeded.get(example.submissionId);
    if (previous?.reviewId && !previous.isExample)
      await markExistingExample(
        tx,
        previous.reviewId,
        previous.reviewText,
        example
      );
  }
  if (seeded.size === REVIEWS.length) return;

  const consent = await new ConsentDocumentRepository(tx).findCurrent();
  if (!consent)
    throw new Error('Не найдено действующее согласие для сида отзывов.');

  const topics = await tx
    .select({ code: requestTopicsTable.code, id: requestTopicsTable.id })
    .from(requestTopicsTable);
  const products = await tx
    .select({ slug: productsTable.slug, id: productsTable.id })
    .from(productsTable)
    .where(
      inArray(productsTable.slug, [
        ...new Set(REVIEWS.map(({ productSlug }) => productSlug)),
      ])
    );
  const productIds = new Map(products.map(({ slug, id }) => [slug, id]));
  const writeRequest = createSeedRequestWriter(tx, {
    consentId: consent.id,
    topics: new Map(topics.map(({ code, id }) => [code, id])),
  });
  const now = new Date();
  const today = moscowDate(now);

  for (const [index, example] of REVIEWS.entries()) {
    if (seeded.has(example.submissionId)) continue;
    const legacy = await findLegacyReview(tx, example.legacyRequest);
    if (legacy) {
      if (!legacy.isExample)
        await markExistingExample(tx, legacy.id, legacy.text, example);
      continue;
    }

    const productId = productIds.get(example.productSlug);
    if (!productId)
      throw new Error(`В каталоге отсутствует модель ${example.productSlug}.`);

    const performedOn = addDays(today, -5 - index * 3);
    const closedAt = new Date(`${performedOn}T12:00:00+03:00`);
    const request = await writeRequest(
      example.topic,
      { name: example.name, phone: '+7000000001' + index },
      'Заявка для примера отзыва',
      new Date(`${addDays(performedOn, -2)}T12:00:00+03:00`),
      {
        publicSubmissionId: example.submissionId,
        status: 'completed',
        closedAt,
        performedOn,
        outcome: 'Работа по заявке завершена.',
        productId,
      }
    );
    const hasExampleConsent = !production && example.status !== 'rejected';
    await tx.insert(reviewsTable).values({
      requestId: request.id,
      consentDocumentId: consent.id,
      name: request.name,
      avatarPath: await writeImage('reviews', example.file),
      text: example.text,
      status: example.status,
      isExample: true,
      createdAt: closedAt,
      publicationConsentAt: hasExampleConsent ? now : null,
      publicationConsentVersion: hasExampleConsent
        ? reviewConsentVersion
        : null,
      publishedAt: example.status === 'accepted' ? now : null,
    });
  }
}

async function markExistingExample(
  tx: DbClient,
  id: string,
  text: string | null,
  example: (typeof REVIEWS)[number]
) {
  const legacy = text === 'Демо · ' + example.text;
  if (!legacy && text !== example.text) return;

  const wasUnpublishedByProductionSeed = and(
    ne(reviewsTable.status, 'rejected'),
    isNull(reviewsTable.publishedAt),
    isNull(reviewsTable.publicationConsentAt),
    isNull(reviewsTable.publicationRevokedAt)
  );
  await tx
    .update(reviewsTable)
    .set({
      isExample: true,
      ...(!legacy &&
        example.status === 'accepted' && {
          status: sql`case when ${wasUnpublishedByProductionSeed} then 'accepted' else ${reviewsTable.status} end`,
          publishedAt: sql`case when ${wasUnpublishedByProductionSeed} then clock_timestamp() else ${reviewsTable.publishedAt} end`,
        }),
    })
    .where(
      and(
        eq(reviewsTable.id, id),
        eq(reviewsTable.isExample, false),
        eq(reviewsTable.text, text),
        legacy ? undefined : isNull(reviewsTable.userId),
        isNull(reviewsTable.inviteId),
        isNull(reviewsTable.submissionId),
        isNull(reviewsTable.publicationConsent)
      )
    );
}

async function findLegacyReview(
  tx: DbClient,
  request: (typeof REVIEWS)[number]['legacyRequest']
) {
  if (!request) return undefined;
  const [review] = await tx
    .select({
      id: reviewsTable.id,
      isExample: reviewsTable.isExample,
      text: reviewsTable.text,
    })
    .from(reviewsTable)
    .innerJoin(requestsTable, eq(reviewsTable.requestId, requestsTable.id))
    .where(
      and(
        eq(requestsTable.text, request.text),
        inArray(requestsTable.phone, [
          request.phone,
          formatPhoneInput(request.phone),
        ])
      )
    )
    .limit(1);
  return review;
}
