import { and, eq, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { db } from '@/shared/infra/db/db';
import { reviewsTable } from '@/shared/infra/db/schema';
import { reviewConsentVersion } from '../../domain/review-consent';

const namedPublicationConsent = and(
  isNotNull(reviewsTable.publicationConsentAt),
  eq(reviewsTable.publicationConsentVersion, reviewConsentVersion),
  sql`${reviewsTable.name} ~ '[^[:space:]]'`,
  sql`${reviewsTable.publicationConsent}->'author'->'showName' = 'true'::jsonb`,
  sql`${reviewsTable.publicationConsent}->'author'->'showPhoto' = 'true'::jsonb`
);

export const canPublishReview = sql<boolean>`(${and(
  namedPublicationConsent,
  isNull(reviewsTable.publicationRevokedAt)
)}) is true`;

export const readyForPublication = and(
  eq(reviewsTable.status, 'accepted'),
  canPublishReview,
  isNull(reviewsTable.publishedAt)
);

export const publicReview = and(
  eq(reviewsTable.status, 'accepted'),
  or(
    canPublishReview,
    and(
      eq(reviewsTable.isExample, true),
      isNull(reviewsTable.publicationRevokedAt)
    )
  ),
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
