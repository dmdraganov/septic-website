import { and, eq, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import { reviewsTable } from '@/shared/infra/db/schema';
import { reviewConsentVersion } from '../../domain/review-consent';

export const publicReview = and(
  eq(reviewsTable.status, 'accepted'),
  or(
    eq(reviewsTable.isExample, true),
    and(
      isNotNull(reviewsTable.publicationConsentAt),
      eq(reviewsTable.publicationConsentVersion, reviewConsentVersion),
      sql`btrim(${reviewsTable.name}) <> ''`,
      sql`${reviewsTable.publicationConsent}->'author'->'showName' = 'true'::jsonb`,
      sql`${reviewsTable.publicationConsent}->'author'->'showPhoto' = 'true'::jsonb`
    )
  ),
  isNull(reviewsTable.publicationRevokedAt),
  isNotNull(reviewsTable.publishedAt)
);

export async function hasPublicReviewAvatar(path: string) {
  const [review] = await db
    .select({ id: reviewsTable.id })
    .from(reviewsTable)
    .where(
      and(
        eq(reviewsTable.avatarPath, path),
        publicReview,
        sql`(${reviewsTable.publicationConsent} is null or ${reviewsTable.publicationConsent}->'author'->>'showPhoto' = 'true')`
      )
    )
    .limit(1);
  return Boolean(review);
}
