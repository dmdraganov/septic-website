import { inArray } from 'drizzle-orm';
import { ConsentDocumentRepository } from '@/modules/legal-documents/infra/repositories/consent-document.repo';
import { LegalDocumentRepository } from '@/modules/legal-documents/infra/repositories/legal-document.repo';
import {
  reviewConsentVersion,
  standardReviewPublication,
} from '@/modules/reviews/domain/review-consent';
import { addDays } from '@/modules/service-account/domain/office-date';
import { moscowDate } from '@/modules/service-account/domain/service-account';
import type { DbClient } from '@/shared/infra/db/db';
import {
  productsTable,
  requestsTable,
  requestTopicsTable,
  reviewsTable,
} from '@/shared/infra/db/schema';
import { REVIEWS } from '../data/reviews';
import type { WriteSeedImage } from '../seed-images';
import { createSeedRequestWriter } from '../seed-request';
import { publishLocalFixtures } from './seed-legal-documents';

export async function seedReviews(tx: DbClient, writeImage: WriteSeedImage) {
  const production = process.env.NODE_ENV === 'production';
  if (!production) await publishLocalFixtures(tx);

  const existing = await tx
    .select({ submissionId: requestsTable.publicSubmissionId })
    .from(requestsTable)
    .where(
      inArray(
        requestsTable.publicSubmissionId,
        REVIEWS.map(({ submissionId }) => submissionId)
      )
    );
  const seeded = new Set(existing.map(({ submissionId }) => submissionId));
  if (seeded.size === REVIEWS.length) return;

  const consent = await new ConsentDocumentRepository(tx).findCurrent();
  if (!consent)
    throw new Error('Не найдено действующее согласие для сида отзывов.');

  const publicationDocument = production
    ? null
    : await new LegalDocumentRepository(tx, 'review-publication').findCurrent();
  if (!production && !publicationDocument)
    throw new Error('Не найдено опубликованное согласие на отзыв.');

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
    const exampleConsent =
      publicationDocument && example.status !== 'rejected'
        ? {
            publicationConsentAt: now,
            publicationConsentVersion: reviewConsentVersion,
            publicationConsentDocumentId: publicationDocument.id,
            publicationConsent: {
              author: {
                ...standardReviewPublication,
                fullName: example.fullName,
                email: 'review-demo@example.test',
              },
            },
          }
        : {};
    await tx.insert(reviewsTable).values({
      requestId: request.id,
      consentDocumentId: consent.id,
      name: request.name,
      avatarPath: await writeImage('reviews', example.file),
      text: example.text,
      status: example.status,
      isExample: true,
      createdAt: closedAt,
      ...exampleConsent,
      publishedAt: example.status === 'accepted' ? now : null,
    });
  }
}
